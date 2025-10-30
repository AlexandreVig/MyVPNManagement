export default defineEventHandler(async (event) => {
  try {
    const { stdout } = await execGitCommand('git branch -a');
    const branches = stdout
      .split('\n')
      .map((branch: string) => branch.trim())
      .filter((branch: string) => branch.length > 0)
      .map((branch: string) => ({
        name: branch.replace(/^\*\s+/, '').replace(/^remotes\/origin\//, ''),
        current: branch.startsWith('*'),
        remote: branch.includes('remotes/')
      }))
      .filter((branch: any, index: number, self: any[]) => 
        index === self.findIndex((b: any) => b.name === branch.name)
      );
    
    return {
      success: true,
      branches
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message
    };
  }
});
