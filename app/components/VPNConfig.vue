<template>
  <div class="vpn-config-container">
    <div class="flex items-center justify-between mb-4">
      <div>
        <h2 class="text-2xl font-semibold">VPN Peer Configuration</h2>
        <p class="text-sm text-muted-foreground mt-1">
          <Icon 
            :name="wsConnected ? 'lucide:circle' : 'lucide:circle-off'" 
            :class="wsConnected ? 'text-green-500' : 'text-red-500'"
            class="inline h-3 w-3 mr-1"
          />
          {{ wsConnected ? 'Connected' : 'Disconnected' }}
          <span v-if="hasChanges" class="ml-3 text-orange-500">
            <Icon name="lucide:alert-circle" class="inline h-3 w-3 mr-1" />
            Unsaved changes
          </span>
        </p>
      </div>
      <div class="flex gap-2">
        <Button 
          @click="loadConfig" 
          variant="outline"
          size="sm"
          :disabled="loading || !wsConnected"
        >
          <Icon name="lucide:refresh-cw" class="mr-2 h-4 w-4" :class="{ 'animate-spin': loading }" />
          Refresh
        </Button>
        <Button 
          @click="openAddDialog" 
          variant="default"
          size="sm"
        >
          <Icon name="lucide:plus" class="mr-2 h-4 w-4" />
          Add Peer
        </Button>
        <Button 
          @click="saveConfig" 
          variant="default"
          size="sm"
          :disabled="!hasChanges || saving || !wsConnected"
        >
          <Icon v-if="saving" name="lucide:loader-2" class="mr-2 h-4 w-4 animate-spin" />
          <Icon v-else name="lucide:save" class="mr-2 h-4 w-4" />
          {{ saving ? 'Saving...' : 'Save Changes' }}
        </Button>
      </div>
    </div>

    <div v-if="loading" class="text-center py-8">
      <Icon name="lucide:loader-2" class="h-8 w-8 animate-spin mx-auto" />
      <p class="mt-2 text-muted-foreground">Loading configuration...</p>
    </div>

    <div v-else-if="peers.length === 0" class="text-center py-12 border rounded-lg">
      <Icon name="lucide:users" class="h-12 w-12 mx-auto text-muted-foreground" />
      <p class="mt-4 text-lg text-muted-foreground">No peers configured</p>
      <p class="text-sm text-muted-foreground">Click "Add Peer" to create your first peer</p>
    </div>

    <div v-else class="space-y-3">
      <div 
        v-for="peer in peers" 
        :key="peer.id"
        class="peer-card border rounded-lg p-4 hover:border-primary/50 transition-colors"
      >
        <div class="flex items-start justify-between">
          <div class="flex-1">
            <div class="flex items-center gap-2 mb-2">
              <Icon name="lucide:user" class="h-5 w-5 text-primary" />
              <h3 class="text-lg font-semibold">{{ peer.name }}</h3>
            </div>
            <div class="space-y-1 text-sm">
              <div class="flex items-start gap-2">
                <span class="text-muted-foreground min-w-24">Public Key:</span>
                <code class="bg-muted px-2 py-0.5 rounded text-xs flex-1 break-all">{{ peer.publicKey }}</code>
              </div>
              <div class="flex items-start gap-2">
                <span class="text-muted-foreground min-w-24">Allowed IPs:</span>
                <code class="bg-muted px-2 py-0.5 rounded text-xs">{{ peer.allowedIPs }}</code>
              </div>
            </div>
          </div>
          <div class="flex gap-2 ml-4">
            <Button 
              @click="openEditDialog(peer)" 
              variant="outline"
              size="sm"
            >
              <Icon name="lucide:pencil" class="h-4 w-4" />
            </Button>
            <Button 
              @click="deletePeer(peer.id)" 
              variant="destructive"
              size="sm"
            >
              <Icon name="lucide:trash-2" class="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>

    <!-- Add/Edit Dialog -->
    <div 
      v-if="showDialog" 
      class="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      @click.self="closeDialog"
    >
      <div class="bg-background border rounded-lg p-6 max-w-lg w-full mx-4 shadow-xl">
        <h3 class="text-xl font-semibold mb-4">
          {{ editingPeer ? 'Edit Peer' : 'Add New Peer' }}
        </h3>
        
        <div class="space-y-4">
          <div>
            <label class="text-sm font-medium mb-2 block">Peer Name</label>
            <input 
              v-model="formData.name"
              type="text"
              placeholder="e.g., client1"
              class="w-full px-3 py-2 border rounded-md bg-background"
              @keyup.enter="submitDialog"
            />
          </div>
          
          <div>
            <label class="text-sm font-medium mb-2 block">Public Key</label>
            <input 
              v-model="formData.publicKey"
              type="text"
              placeholder="e.g., <client-public-key-hex>"
              class="w-full px-3 py-2 border rounded-md bg-background font-mono text-sm"
              @keyup.enter="submitDialog"
            />
          </div>
          
          <div>
            <label class="text-sm font-medium mb-2 block">Allowed IPs</label>
            <input 
              v-model="formData.allowedIPs"
              type="text"
              placeholder="e.g., 10.0.0.2/32"
              class="w-full px-3 py-2 border rounded-md bg-background"
              @keyup.enter="submitDialog"
            />
          </div>
        </div>
        
        <div class="flex gap-2 mt-6 justify-end">
          <Button 
            @click="closeDialog" 
            variant="outline"
            size="sm"
          >
            Cancel
          </Button>
          <Button 
            @click="submitDialog" 
            variant="default"
            size="sm"
            :disabled="!formData.name || !formData.publicKey || !formData.allowedIPs"
          >
            {{ editingPeer ? 'Update' : 'Add' }}
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue';
import { Button } from '@/components/ui/button';
import { toast } from 'vue-sonner';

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

const loading = ref(false);
const saving = ref(false);
const peers = ref<Peer[]>([]);
const originalPeers = ref<Peer[]>([]);
const interfaceConfig = ref<VPNConfig['interface']>({
  privateKey: '',
  address: '',
  listenPort: '',
  mtu: ''
});

const { send, subscribe, isConnected: wsConnected } = useWebSocket();

const showDialog = ref(false);
const editingPeer = ref<Peer | null>(null);
const formData = ref({
  name: '',
  publicKey: '',
  allowedIPs: ''
});

const hasChanges = computed(() => {
  return JSON.stringify(peers.value) !== JSON.stringify(originalPeers.value);
});

const loadConfig = () => {
  loading.value = true;
  send({ type: 'vpn_reload' });
};

const saveConfig = () => {
  saving.value = true;
  
  const config: VPNConfig = {
    interface: interfaceConfig.value,
    peers: peers.value
  };
  
  send({ type: 'vpn_save', data: config });
};

const openAddDialog = () => {
  editingPeer.value = null;
  formData.value = {
    name: '',
    publicKey: '',
    allowedIPs: ''
  };
  showDialog.value = true;
};

const openEditDialog = (peer: Peer) => {
  editingPeer.value = peer;
  formData.value = {
    name: peer.name,
    publicKey: peer.publicKey,
    allowedIPs: peer.allowedIPs
  };
  showDialog.value = true;
};

const closeDialog = () => {
  showDialog.value = false;
  editingPeer.value = null;
  formData.value = {
    name: '',
    publicKey: '',
    allowedIPs: ''
  };
};

const submitDialog = () => {
  if (!formData.value.name || !formData.value.publicKey || !formData.value.allowedIPs) {
    toast.error('All fields are required');
    return;
  }
  
  if (editingPeer.value) {
    // Update existing peer
    const index = peers.value.findIndex(p => p.id === editingPeer.value!.id);
    if (index !== -1 && peers.value[index]) {
      const peer = peers.value[index];
      peers.value[index] = {
        id: peer.id,
        name: formData.value.name,
        publicKey: formData.value.publicKey,
        allowedIPs: formData.value.allowedIPs
      };
      toast.success('Peer updated');
    }
  } else {
    // Add new peer
    const newPeer: Peer = {
      id: `peer-${Date.now()}`,
      name: formData.value.name,
      publicKey: formData.value.publicKey,
      allowedIPs: formData.value.allowedIPs
    };
    peers.value.push(newPeer);
    toast.success('Peer added');
  }
  
  closeDialog();
};

const deletePeer = (id: string) => {
  if (confirm('Are you sure you want to delete this peer?')) {
    peers.value = peers.value.filter(p => p.id !== id);
    toast.success('Peer deleted');
  }
};

onMounted(() => {
  // Subscribe to WebSocket messages
  const unsubscribe = subscribe((message) => {
    switch (message.type) {
      case 'vpn_config':
        interfaceConfig.value = message.data.interface;
        peers.value = message.data.peers;
        originalPeers.value = JSON.parse(JSON.stringify(message.data.peers));
        loading.value = false;
        break;
        
      case 'vpn_saved':
        saving.value = false;
        originalPeers.value = JSON.parse(JSON.stringify(peers.value));
        toast.success(message.data);
        break;
        
      case 'vpn_error':
        loading.value = false;
        saving.value = false;
        toast.error(message.data);
        break;
    }
  });

  // Clean up on unmount
  onUnmounted(unsubscribe);
});
</script>

<style scoped>
.vpn-config-container {
  max-width: 1200px;
  margin: 0 auto;
}

.peer-card {
  background: var(--background);
}
</style>
