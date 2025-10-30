export default defineEventHandler(async (event) => {
  try {
    const { stdout: branch } = await execGitCommand('git branch --show-current');
    const { stdout: status } = await execGitCommand('git status --porcelain');
    
    return {
      success: true,
      branch: branch.trim(),
      hasChanges: status.trim().length > 0,
      status: status.trim()
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message
    };
  }
});
