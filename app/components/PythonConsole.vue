<template>
  <div class="python-console-container">
    <div class="flex items-center justify-between mb-4">
      <div>
        <h2 class="text-2xl font-semibold">VPN Runner</h2>
        <p class="text-sm text-muted-foreground mt-1">
          Script: <code class="bg-muted px-2 py-0.5 rounded">{{ scriptName }}</code>
          <span class="ml-3">
            <Icon 
              :name="wsConnected ? 'lucide:circle' : 'lucide:circle-off'" 
              :class="wsConnected ? 'text-green-500' : 'text-red-500'"
              class="inline h-3 w-3 mr-1"
            />
            {{ wsConnected ? 'Connected' : 'Disconnected' }}
          </span>
        </p>
      </div>
      <div class="flex gap-2">
        <Button 
          @click="runScript" 
          :disabled="isRunning || !wsConnected"
          variant="default"
          size="sm"
        >
          <Icon v-if="isRunning" name="lucide:loader-2" class="mr-2 h-4 w-4 animate-spin" />
          <Icon v-else name="lucide:play" class="mr-2 h-4 w-4" />
          {{ isRunning ? 'Running...' : 'Run Script' }}
        </Button>
        <Button 
          @click="stopScript" 
          :disabled="!isRunning || !wsConnected"
          variant="destructive"
          size="sm"
        >
          <Icon name="lucide:square" class="mr-2 h-4 w-4" />
          Stop
        </Button>
        <Button 
          @click="clearLogs" 
          variant="outline"
          size="sm"
        >
          <Icon name="lucide:trash-2" class="mr-2 h-4 w-4" />
          Clear
        </Button>
      </div>
    </div>
    
    <div class="console-output bg-black text-green-400 rounded-lg p-4 font-mono text-sm h-96 overflow-y-auto">
      <div v-if="logs.length === 0" class="text-muted-foreground">
        No output yet. Click "Run Script" to start.
      </div>
      <div v-for="(log, index) in logs" :key="index" class="log-line" :class="log.type">
        <span class="text-gray-500">[{{ log.timestamp }}]</span>
        <span :class="{
          'text-green-400': log.type === 'stdout',
          'text-red-400': log.type === 'stderr',
          'text-yellow-400': log.type === 'error' || log.type === 'stopped',
          'text-blue-400': log.type === 'exit' || log.type === 'started'
        }">{{ log.data }}</span>
      </div>
      <div ref="logEnd"></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick, onMounted, onUnmounted } from 'vue';
import { Button } from '@/components/ui/button';
import { toast } from 'vue-sonner';

interface Log {
  type: 'stdout' | 'stderr' | 'error' | 'exit' | 'started' | 'stopped' | 'status';
  data: string;
  timestamp: string;
}

const logs = ref<Log[]>([]);
const isRunning = ref(false);
const logEnd = ref<HTMLElement | null>(null);
const scriptName = ref('Loading...');

const { send, subscribe, isConnected: wsConnected } = useWebSocket();

const scrollToBottom = () => {
  nextTick(() => {
    if (logEnd.value) {
      logEnd.value.scrollIntoView({ behavior: 'smooth' });
    }
  });
};

const addLog = (type: Log['type'], data: string) => {
  const timestamp = new Date().toLocaleTimeString();
  logs.value.push({ type, data, timestamp });
  scrollToBottom();
};

const clearLogs = () => {
  logs.value = [];
  toast.success('Console cleared');
};

const stopScript = () => {
  send({ type: 'script_stop' });
};

const runScript = () => {
  send({ type: 'script_start' });
};

onMounted(() => {
  // Subscribe to WebSocket messages
  const unsubscribe = subscribe((message) => {
    switch (message.type) {
      case 'script_status':
        scriptName.value = message.script || 'Loading...';
        isRunning.value = message.data === 'running';
        break;
      case 'script_started':
        isRunning.value = true;
        addLog('started', message.data);
        toast.success('Script started');
        break;
      case 'script_stopped':
        isRunning.value = false;
        addLog('stopped', message.data);
        toast.info('Script stopped');
        break;
      case 'script_exit':
        isRunning.value = false;
        addLog('exit', message.data);
        toast.success('Script completed');
        break;
      case 'script_stdout':
        addLog('stdout', message.data);
        break;
      case 'script_stderr':
        addLog('stderr', message.data);
        break;
      case 'script_error':
        addLog('error', message.data);
        break;
    }
  });

  // Clean up on unmount
  onUnmounted(unsubscribe);
});
</script>

<style scoped>
.python-console-container {
  max-width: 1200px;
  margin: 0 auto;
}

.console-output {
  background: #0d1117;
  border: 1px solid #30363d;
}

.console-output::-webkit-scrollbar {
  width: 8px;
}

.console-output::-webkit-scrollbar-track {
  background: #161b22;
}

.console-output::-webkit-scrollbar-thumb {
  background: #30363d;
  border-radius: 4px;
}

.console-output::-webkit-scrollbar-thumb:hover {
  background: #484f58;
}

.log-line {
  margin-bottom: 0.25rem;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
