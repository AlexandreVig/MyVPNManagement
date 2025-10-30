<template>
  <nav class="border-b w-full shadow sticky top-0 z-50 bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
    <div class="container mx-auto flex h-16 items-center px-4 justify-between">
      <div class="flex items-center gap-2">
        <h1 class="text-xl font-semibold">VPN Manager</h1>
      </div>
      
      <div class="flex items-center gap-3">
        <div class="flex items-center gap-2">
          <label class="text-sm font-medium">Branch:</label>
          <Select v-model="selectedBranch" @update:model-value="handleBranchChange" :disabled="loading">
            <SelectTrigger class="w-[200px]">
              <SelectValue :placeholder="selectedBranch || 'Select a branch'" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Local Branches</SelectLabel>
                <SelectItem 
                  v-for="branch in localBranches" 
                  :key="branch.name" 
                  :value="branch.name"
                  class="cursor-pointer"
                >
                  <div class="flex items-center gap-2">
                    <span :class="branch.current ? 'text-green-600 font-semibold' : ''">
                      {{ branch.name }}
                    </span>
                    <span v-if="branch.current" class="text-xs text-green-600">(current)</span>
                  </div>
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        
        <div class="flex gap-2">
          <Button 
            @click="handleFetch" 
            variant="outline"
            size="sm"
            :disabled="loading"
            title="Fetch updates from remote"
          >
            <Icon v-if="loading" name="lucide:loader-2" class="mr-2 h-4 w-4 animate-spin" />
            <Icon v-else name="lucide:refresh-cw" class="mr-2 h-4 w-4" />
            Fetch
          </Button>
          
          <Button 
            @click="handlePull" 
            variant="outline"
            size="sm"
            :disabled="loading"
            title="Pull changes from remote"
          >
            <Icon v-if="loading" name="lucide:loader-2" class="mr-2 h-4 w-4 animate-spin" />
            <Icon v-else name="codicon:repo-pull" class="mr-2 h-4 w-4" />
            Pull
          </Button>
        </div>
      </div>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { toast } from 'vue-sonner'

interface GitStatus {
  success: boolean;
  branch: string;
  hasChanges: boolean;
  status: string;
  error?: string;
}

interface Branch {
  name: string;
  current: boolean;
  remote: boolean;
}

const status = ref<GitStatus | null>(null);
const branches = ref<Branch[]>([]);
const loading = ref(false);
const selectedBranch = ref('');

const localBranches = computed(() => {
  return branches.value.filter(b => !b.remote);
});

const showMessage = (msg: string, type: 'success' | 'error' | 'info') => {
  if (type === 'success') {
    toast.success(msg);
  } else if (type === 'error') {
    toast.error(msg);
  } else {
    toast.info(msg);
  }
};

const fetchData = async () => {
  loading.value = true;
  try {
    const [statusData, branchesData] = await Promise.all([
      $fetch('/api/git/status'),
      $fetch('/api/git/branches')
    ]);
    
    if (statusData.success) {
      status.value = statusData as GitStatus;
      selectedBranch.value = statusData.branch;
    }
    
    if (branchesData.success) {
      branches.value = branchesData.branches;
    }
  } catch (err: any) {
    showMessage(err.message || 'Failed to fetch git data', 'error');
  } finally {
    loading.value = false;
  }
};

const handleBranchChange = async (newBranch: any) => {
  const branchName = String(newBranch);
  const currentBranch = status.value?.branch;
  
  if (!branchName || branchName === currentBranch) {
    return;
  }
  
  selectedBranch.value = branchName;
  
  loading.value = true;
  try {
    showMessage(`Switching to branch ${selectedBranch.value}...`, 'info');
    
    // First switch to the branch
    const switchResult = await $fetch('/api/git/checkout', {
      method: 'POST',
      body: { branch: selectedBranch.value }
    });
    
    if (!switchResult.success) {
      const errorMsg = 'error' in switchResult ? String(switchResult.error) : 'Failed to switch branch';
      showMessage(errorMsg, 'error');
      selectedBranch.value = currentBranch || ''; // Revert selection
      loading.value = false;
      return;
    }
    
    // Then pull from remote
    const pullResult = await $fetch('/api/git/pull', {
      method: 'POST'
    });
    
    if (pullResult.success) {
      showMessage(`Switched to ${selectedBranch.value} and pulled successfully`, 'success');
    } else {
      const errorMsg = 'error' in pullResult ? String(pullResult.error) : 'Pull failed';
      showMessage(`Switched to ${selectedBranch.value} but pull failed: ${errorMsg}`, 'error');
    }
    
    // Refresh data after branch change
    await fetchData();
    
  } catch (err: any) {
    showMessage(err.message || 'Failed to switch branch', 'error');
    selectedBranch.value = currentBranch || ''; // Revert selection
    loading.value = false;
  }
};

const handleFetch = async () => {
  loading.value = true;
  try {
    showMessage('Fetching updates...', 'info');
    
    const result = await $fetch('/api/git/fetch', {
      method: 'POST'
    });
    
    if (result.success) {
      showMessage('Fetch completed successfully', 'success');
      // Refresh data after fetch
      await fetchData();
    } else {
      const errorMsg = 'error' in result ? String(result.error) : 'Failed to fetch';
      showMessage(errorMsg, 'error');
      loading.value = false;
    }
  } catch (err: any) {
    showMessage(err.message || 'Failed to fetch', 'error');
    loading.value = false;
  }
};

const handlePull = async () => {
  loading.value = true;
  try {
    showMessage('Pulling changes...', 'info');
    
    const result = await $fetch('/api/git/pull', {
      method: 'POST'
    });
    
    if (result.success) {
      showMessage('Pull completed successfully', 'success');
      // Refresh data after pull
      await fetchData();
    } else {
      const errorMsg = 'error' in result ? String(result.error) : 'Failed to pull';
      showMessage(errorMsg, 'error');
      loading.value = false;
    }
  } catch (err: any) {
    showMessage(err.message || 'Failed to pull', 'error');
    loading.value = false;
  }
};

// Initial data fetch on mount
onMounted(() => {
  fetchData();
});
</script>
