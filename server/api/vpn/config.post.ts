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

export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event);
    const { config } = body as { config: VPNConfig };
    
    if (!config) {
      return {
        success: false,
        error: 'Config is required'
      };
    }
    
    const repoPath = process.env.GIT_REPO_PATH || process.cwd();
    const configPath = join(repoPath, 'server_conf.ini');
    
    const content = await generateConfig(config);
    await fs.writeFile(configPath, content, 'utf-8');
    
    console.log('[VPN Config] Configuration saved successfully');
    
    return {
      success: true,
      message: 'Configuration saved successfully'
    };
  } catch (error: any) {
    console.error('[VPN Config] Error saving config:', error);
    return {
      success: false,
      error: error.message
    };
  }
});
