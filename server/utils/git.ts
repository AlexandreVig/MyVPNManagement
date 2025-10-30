import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export const getRepoPath = (): string => {
  const repoPath = process.env.GIT_REPO_PATH || process.cwd();
  return repoPath;
};

export const execGitCommand = async (command: string) => {
  const repoPath = getRepoPath();
  return execAsync(command, { cwd: repoPath });
};
