# Git Repository Management Web App

A modern web application built with Nuxt 4 for managing Git repositories on the server. This app provides a clean interface to view repository status, switch branches, and perform git operations like fetch and pull.

## Features

🌿 **Branch Management**
- View current branch in the navbar
- Switch between branches with a dropdown selector
- Automatic pull after branch switch
- View all local and remote branches

🔄 **Git Operations**
- **Fetch**: Update remote tracking branches
- **Pull**: Pull changes from remote to current branch
- **Status**: View working directory status and uncommitted changes

🎨 **Modern UI**
- Beautiful gradient navbar
- Real-time status updates
- Success/error notifications
- Responsive design

## Setup

Install dependencies:

```bash
bun install
```

## Configuration

Configure the git repository path in `.env`:

```bash
# Path to the git repository to manage
# If not set, defaults to the current working directory
GIT_REPO_PATH=/path/to/your/repository
```

If `GIT_REPO_PATH` is not set, the app will manage the repository in its own directory.

## Development Server

Start the development server on `http://localhost:3000`:

```bash
bun run dev
```

## How to Use

1. **View Current Branch**: The navbar displays the current branch
2. **Switch Branches**: Select a branch from the dropdown to switch (performs `git switch` + `git pull`)
3. **Fetch**: Click the "Fetch" button to fetch updates from remote
4. **Pull**: Click the "Pull" button to pull changes from remote
5. **View Status**: The main page shows repository status and all branches

## API Endpoints

- `GET /api/git/status` - Get current branch and status
- `GET /api/git/branches` - List all branches
- `POST /api/git/checkout` - Switch to a branch
- `POST /api/git/fetch` - Fetch from remote
- `POST /api/git/pull` - Pull from remote

## Production

Build the application for production:

```bash
bun run build
```

Preview production build:

```bash
bun run preview
```

## Tech Stack

- **Nuxt 4** - Vue.js framework
- **Vue 3** - Progressive JavaScript framework
- **TypeScript** - Type-safe code
- **Bun** - Fast JavaScript runtime
