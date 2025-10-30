import { spawn, ChildProcess } from 'child_process';
import { promises as fs } from 'fs';
import { join } from 'path';
import type { Peer } from 'crossws';

// ========== Python Script Types & State ==========
let pythonProcess: ChildProcess | null = null;
let isRunning = false;

// ========== VPN Config Types & State ==========
interface VPNPeer {
  id: string;
  name: string;
  publicKey: string;
  allowedIPs: string;
}

interface VPNConfig {
  interface: {
    privateKey: string;
    address: string;
    listenPort: string;
    mtu: string;
  };
  peers: VPNPeer[];
}

let currentConfig: VPNConfig | null = null;

// ========== Shared State ==========
let connectedClients: Set<Peer> = new Set();

function broadcastToClients(message: any) {
  const payload = JSON.stringify(message);
  console.log(`[WebSocket] Broadcasting to ${connectedClients.size} clients:`, message.type);
  
  connectedClients.forEach((client) => {
    try {
      client.send(payload);
    } catch (error) {
      console.error('[WebSocket] Failed to send to client:', error);
    }
  });
}

// ========== Python Script Functions ==========
function startPythonScript() {
  if (isRunning) {
    broadcastToClients({ type: 'script_error', data: 'Script is already running' });
    return;
  }

  const repoPath = process.env.GIT_REPO_PATH || process.cwd();
  const scriptPath = process.env.PYTHON_SCRIPT;

  if (!scriptPath) {
    broadcastToClients({ type: 'script_error', data: 'PYTHON_SCRIPT not configured in .env' });
    return;
  }

  console.log(`[WebSocket] Starting script: ${scriptPath}`);
  console.log(`[WebSocket] Working directory: ${repoPath}`);

  isRunning = true;
  
  pythonProcess = spawn('python3', ['-u', scriptPath], {
    cwd: repoPath,
    shell: false,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  broadcastToClients({ 
    type: 'script_started', 
    data: `Script started: ${scriptPath}`,
    pid: pythonProcess.pid 
  });

  pythonProcess.stdout?.on('data', (data) => {
    const output = data.toString();
    console.log(`[WebSocket] STDOUT: ${output.trim()}`);
    broadcastToClients({ type: 'script_stdout', data: output });
  });

  pythonProcess.stderr?.on('data', (data) => {
    const output = data.toString();
    console.log(`[WebSocket] STDERR: ${output.trim()}`);
    broadcastToClients({ type: 'script_stderr', data: output });
  });

  pythonProcess.on('error', (error) => {
    console.error(`[WebSocket] ERROR:`, error);
    broadcastToClients({ type: 'script_error', data: error.message });
    isRunning = false;
    pythonProcess = null;
  });

  pythonProcess.on('close', (code) => {
    console.log(`[WebSocket] Process exited with code: ${code}`);
    broadcastToClients({ 
      type: 'script_exit', 
      data: `Process exited with code ${code}` 
    });
    isRunning = false;
    pythonProcess = null;
  });
}

function stopPythonScript() {
  if (!pythonProcess || !isRunning) {
    broadcastToClients({ type: 'script_error', data: 'No script is running' });
    return;
  }

  console.log(`[WebSocket] Stopping process: ${pythonProcess.pid}`);
  
  try {
    pythonProcess.kill('SIGTERM');
    broadcastToClients({ type: 'script_stopped', data: 'Script stopped by user' });
  } catch (error: any) {
    console.error('[WebSocket] Failed to stop process:', error);
    broadcastToClients({ type: 'script_error', data: `Failed to stop: ${error.message}` });
  }
}

// ========== VPN Config Functions ==========
async function parseConfig(content: string): Promise<VPNConfig> {
  const lines = content.split('\n');
  const config: VPNConfig = {
    interface: {
      privateKey: '',
      address: '',
      listenPort: '',
      mtu: ''
    },
    peers: []
  };

  let currentSection = '';
  let currentPeer: Partial<VPNPeer> = {};

  for (const line of lines) {
    const trimmed = line.trim();
    
    if (trimmed.startsWith('[Interface]')) {
      currentSection = 'interface';
    } else if (trimmed.startsWith('[Peer]')) {
      if (currentPeer.name) {
        config.peers.push({
          id: `peer-${config.peers.length}`,
          name: currentPeer.name!,
          publicKey: currentPeer.publicKey || '',
          allowedIPs: currentPeer.allowedIPs || ''
        });
      }
      currentSection = 'peer';
      currentPeer = {};
    } else if (trimmed && !trimmed.startsWith('#')) {
      const [key, ...valueParts] = trimmed.split('=');
      const value = valueParts.join('=').trim();
      
      if (currentSection === 'interface') {
        const keyName = key.trim();
        if (keyName === 'PrivateKey') config.interface.privateKey = value;
        else if (keyName === 'Address') config.interface.address = value;
        else if (keyName === 'ListenPort') config.interface.listenPort = value;
        else if (keyName === 'MTU') config.interface.mtu = value;
      } else if (currentSection === 'peer') {
        const keyName = key.trim();
        if (keyName === 'PeerName') currentPeer.name = value;
        else if (keyName === 'PublicKey') currentPeer.publicKey = value;
        else if (keyName === 'AllowedIPs') currentPeer.allowedIPs = value;
      }
    }
  }

  // Add last peer if exists
  if (currentPeer.name) {
    config.peers.push({
      id: `peer-${config.peers.length}`,
      name: currentPeer.name!,
      publicKey: currentPeer.publicKey || '',
      allowedIPs: currentPeer.allowedIPs || ''
    });
  }

  return config;
}

async function generateConfig(config: VPNConfig): Promise<string> {
  let content = '[Interface]\n';
  content += `PrivateKey = ${config.interface.privateKey}\n`;
  content += `Address = ${config.interface.address}\n`;
  content += `ListenPort = ${config.interface.listenPort}\n`;
  content += `MTU = ${config.interface.mtu}\n`;
  
  for (const peer of config.peers) {
    content += '\n[Peer]\n';
    content += `PeerName = ${peer.name}\n`;
    content += `PublicKey = ${peer.publicKey}\n`;
    content += `AllowedIPs = ${peer.allowedIPs}\n`;
  }
  
  return content;
}

async function loadConfig(): Promise<VPNConfig> {
  const repoPath = process.env.GIT_REPO_PATH || process.cwd();
  const configPath = join(repoPath, 'server_conf.ini');
  
  const content = await fs.readFile(configPath, 'utf-8');
  return await parseConfig(content);
}

async function saveConfig(config: VPNConfig): Promise<void> {
  const repoPath = process.env.GIT_REPO_PATH || process.cwd();
  const configPath = join(repoPath, 'server_conf.ini');
  
  const content = await generateConfig(config);
  await fs.writeFile(configPath, content, 'utf-8');
}

// ========== WebSocket Handler ==========
export default defineWebSocketHandler({
  async open(peer) {
    console.log(`[WebSocket] Client connected. Total clients: ${connectedClients.size + 1}`);
    connectedClients.add(peer);
    
    // Send initial status
    try {
      // Load VPN config
      currentConfig = await loadConfig();
      peer.send(JSON.stringify({ 
        type: 'vpn_config', 
        data: currentConfig
      }));
      
      // Send script status
      peer.send(JSON.stringify({ 
        type: 'script_status', 
        data: isRunning ? 'running' : 'idle',
        script: process.env.PYTHON_SCRIPT || 'Not configured'
      }));
    } catch (error: any) {
      peer.send(JSON.stringify({ 
        type: 'error', 
        data: `Failed to load initial state: ${error.message}`
      }));
    }
  },

  async message(peer, message) {
    const data = message.text();
    console.log('[WebSocket] Received message:', data.substring(0, 100));
    
    try {
      const command = JSON.parse(data);
      
      switch (command.type) {
        // ========== Script Commands ==========
        case 'script_start':
          startPythonScript();
          break;
          
        case 'script_stop':
          stopPythonScript();
          break;
        
        // ========== VPN Config Commands ==========
        case 'vpn_reload':
          currentConfig = await loadConfig();
          broadcastToClients({ 
            type: 'vpn_config', 
            data: currentConfig 
          });
          break;
          
        case 'vpn_save':
          if (!command.data) {
            peer.send(JSON.stringify({ 
              type: 'vpn_error', 
              data: 'Config data is required' 
            }));
            return;
          }
          
          currentConfig = command.data;
          if (currentConfig) {
            await saveConfig(currentConfig);
          }
          
          // Broadcast updated config to all clients
          broadcastToClients({ 
            type: 'vpn_config', 
            data: currentConfig 
          });
          
          broadcastToClients({ 
            type: 'vpn_saved', 
            data: 'Configuration saved successfully' 
          });
          break;
          
        default:
          peer.send(JSON.stringify({ 
            type: 'error', 
            data: 'Unknown command' 
          }));
      }
    } catch (error: any) {
      console.error('[WebSocket] Error processing message:', error);
      peer.send(JSON.stringify({ 
        type: 'error', 
        data: error.message 
      }));
    }
  },

  close(peer) {
    connectedClients.delete(peer);
    console.log(`[WebSocket] Client disconnected. Total clients: ${connectedClients.size}`);
  },

  error(peer, error) {
    console.error('[WebSocket] Error:', error);
  }
});
