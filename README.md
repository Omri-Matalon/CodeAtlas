# CodeAtlas MVP

A dynamic codebase mapping and visualization tool that creates knowledge graphs from your code, detects dependency conflicts, and performs comprehensive security reviews.

## 🚀 Features

- **Interactive Knowledge Graph**: Visualize your codebase as a dynamic graph with nodes for files, classes, functions, and dependencies
- **Multi-Language Support**: Analyzes JavaScript/TypeScript and Python projects with extensible architecture
- **Security Analysis**: Runs Semgrep, TruffleHog, and package audits to identify vulnerabilities
- **Conflict Detection**: Detects circular dependencies, version conflicts, and naming collisions
- **Real-time Visualization**: Interactive graph with zoom, pan, search, and detailed node inspection
- **Code Preview**: Monaco Editor integration for viewing source code with syntax highlighting

## 🛠️ Tech Stack

- **Frontend**: Next.js 14, TypeScript, Tailwind CSS, shadcn/ui
- **Visualization**: Cytoscape.js with Dagre layout
- **Code Editor**: Monaco Editor
- **Analysis**: ts-morph, madge, AST parsing
- **Security**: Semgrep, TruffleHog, npm/pip audit
- **Package Manager**: pnpm

## 📋 Prerequisites

- macOS (Apple Silicon)
- Node.js v20+
- pnpm
- Python 3.11+
- Git
- Homebrew

### Required Tools (installed via Homebrew)
- graphviz
- universal-ctags
- ripgrep
- tree-sitter
- semgrep
- trufflehog
- gh (GitHub CLI)
- openjdk

## 🚀 Quick Start

1. **Clone and Setup**
   ```bash
   git clone <repository-url>
   cd CodeAtlas
   make setup
   ```

2. **Start Development Server**
   ```bash
   make dev
   # or
   cd app && pnpm dev
   ```

3. **Open in Browser**
   Navigate to `http://localhost:3000`

## 📁 Project Structure

```
CodeAtlas/
├── app/                    # Next.js application
│   ├── src/
│   │   ├── app/           # App router pages
│   │   ├── components/    # React components
│   │   ├── lib/          # Core libraries
│   │   │   ├── analysis/ # Code analyzers
│   │   │   ├── security/ # Security tools
│   │   │   └── visualization/ # Graph rendering
│   │   └── types/        # TypeScript definitions
│   └── package.json
├── workspace/             # Cloned repositories
├── data/runs/            # Analysis results
├── samples/              # Demo projects
│   ├── express-app/      # Node.js sample
│   └── python-service/   # Python sample
└── Makefile             # Build commands
```

## 🎯 Usage

### 1. Analyze a Repository

**GitHub Repository:**
- Enter the repository URL (e.g., `https://github.com/user/repo`)
- Optionally provide a GitHub token for private repos
- Click "Analyze Repository"

**Local Path:**
- Enter the local path to your project
- Click "Analyze Local Project"

### 2. Demo Mode
- Click "Try Demo Mode" to see a sample analysis with mock data

### 3. Explore the Graph
- **Zoom/Pan**: Use mouse wheel and drag to navigate
- **Search**: Use the search bar to filter nodes
- **Node Details**: Click on nodes to view detailed information
- **Security Overlay**: Toggle to highlight security-related nodes

## 🔧 API Endpoints

- `POST /api/ingest` - Start repository analysis
- `GET /api/status?runId=<id>` - Check analysis progress
- `GET /api/graph?runId=<id>` - Get graph data
- `GET /api/report/security?runId=<id>` - Get security report
- `GET /api/file?runId=<id>&path=<path>` - Get file content

## 🛡️ Security Analysis

CodeAtlas performs comprehensive security analysis:

- **Semgrep**: OWASP rules and custom patterns
- **TruffleHog**: Secret detection
- **Package Audits**: npm audit, pip-audit
- **Categories**: Input validation, Auth/AuthZ, Secrets, Supply chain, Config, Data protection

## 🔍 Conflict Detection

Identifies various types of conflicts:

- **Circular Dependencies**: Detects import cycles
- **Version Conflicts**: Multiple versions of the same package
- **Name Collisions**: Duplicate function/class names across files
- **License Conflicts**: Incompatible license combinations

## 📊 Graph Visualization

### Node Types
- **Repository**: Root project node
- **Directory**: Folder structure
- **File**: Source files
- **Class**: Class definitions
- **Function**: Function definitions
- **Module**: Imported modules
- **Package**: Dependencies

### Edge Types
- **IMPORTS**: Module imports
- **CALLS**: Function calls
- **DEFINES**: File defines class/function
- **DEPENDS_ON**: Package dependencies
- **CIRCULAR**: Circular dependencies (red)
- **CONFLICTS_WITH**: Version conflicts (dashed)

## 🎨 Customization

### Adding New Analyzers
1. Create analyzer class in `src/lib/analysis/`
2. Implement the `analyze()` method
3. Register in `orchestrator.ts`

### Adding Security Tools
1. Create security runner in `src/lib/security/`
2. Implement the `analyze()` method
3. Register in `security-analyzer.ts`

## 🚀 Deployment

### Production Build
```bash
make build
make start
```

### Environment Variables
Create `.env.local` in the app directory:
```
WORKSPACE_DIR=../workspace
DATA_DIR=../data
GITHUB_TOKEN=your_github_token
```

## 🧪 Testing

### Sample Projects
- `samples/express-app/` - Node.js Express application
- `samples/python-service/` - Python Flask service

### Security Scans
```bash
make scan:semgrep    # Run Semgrep
make scan:secrets    # Run TruffleHog
make scan:node       # Run npm audit
make scan:python     # Run pip-audit
```

## 📝 Development

### Available Commands
```bash
make setup          # Setup development environment
make dev            # Start development server
make build          # Build for production
make start          # Start production server
make demo           # Run demo mode
make clean          # Clean build artifacts
make help           # Show all commands
```

### Code Style
- TypeScript with strict mode
- ESLint configuration
- Prettier formatting
- Tailwind CSS for styling

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🆘 Support

For issues and questions:
1. Check the GitHub issues
2. Review the documentation
3. Create a new issue with detailed information

## 🎯 Roadmap

- [ ] Support for more languages (Java, Go, Rust)
- [ ] Advanced security rules
- [ ] Team collaboration features
- [ ] CI/CD integration
- [ ] Performance optimization
- [ ] Mobile responsive design
- [ ] Export capabilities (PDF, SVG)
- [ ] Real-time collaboration
- [ ] Advanced filtering and search
- [ ] Custom visualization themes

---

**CodeAtlas** - Transform your codebase into actionable insights! 🗺️✨
