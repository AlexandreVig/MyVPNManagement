import { promises as fs } from 'fs';
import { join } from 'path';

interface Peer {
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
  peers: Peer[];
}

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
  let currentPeer: Partial<Peer> = {};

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

export default defineEventHandler(async (event) => {
  try {
    const repoPath = process.env.GIT_REPO_PATH || process.cwd();
    const configPath = join(repoPath, 'server_conf.ini');
    
    const content = await fs.readFile(configPath, 'utf-8');
    const config = await parseConfig(content);
    
    return {
      success: true,
      config
    };
  } catch (error: any) {
    console.error('[VPN Config] Error reading config:', error);
    return {
      success: false,
      error: error.message
    };
  }
});
