
# Privacy-First Research Assistant

A local AI-powered research assistant that enables users to upload, analyze, and interact with documents through natural language queries using Retrieval-Augmented Generation (RAG).

The application combines local large language models, semantic search, vector databases, and multimodal document processing to generate context-aware answers with traceable citations without requiring cloud-based AI services.

## Project Overview

Traditional AI-powered document analysis platforms often rely on external cloud services, raising concerns about data privacy and confidentiality.

This project addresses these concerns by implementing a locally hosted research assistant that processes documents, generates embeddings, retrieves relevant information, and produces AI-generated responses on the user's own machine.

## Key Features

- **Local AI Processing:** Uses Ollama and Gemma 3 for local answer generation.
- **Retrieval-Augmented Generation:** Retrieves relevant document content before generating answers.
- **Hybrid PDF Processing:** Extracts selectable text and analyzes visual content from PDFs.
- **Image Understanding:** Supports document images and scanned content.
- **Semantic Search:** Uses vector embeddings to retrieve contextually relevant information.
- **Multi-Document Research:** Allows users to query multiple selected documents simultaneously.
- **Clickable Citations:** Connects generated answers to supporting document evidence.
- **Document Management:** Supports uploading, viewing, and deleting indexed documents.
- **Duplicate Detection:** Uses SHA-256 hashing to detect duplicate uploads.
- **System Health Monitoring:** Displays the availability of local AI and database services.
- **Answer Export:** Supports copying responses and exporting research answers as Markdown.
- **Responsive Interface:** Provides a modern, dark-themed research dashboard.
- **Privacy-Focused Architecture:** Keeps core document processing and AI inference local.

## Application Preview

### Research Dashboard

![Dashboard](docs/screenshots/Dashboard1.png)

![Dashboard Overview](docs/screenshots/Dashboard2.png)

### Document Upload and Management

Upload and index research documents for semantic retrieval.

![Document Upload](docs/screenshots/Document%20upload.png)

### AI-Powered Research Chat

Ask natural language questions and receive document-grounded answers.

![Research Chat](docs/screenshots/Research%20chat.png)

### Source Citations and Supporting Evidence

Inspect the document excerpts used to generate answers.

![Citation Evidence](docs/screenshots/Citation-evidence.png)

### Multi-Document Research

Select multiple documents and retrieve relevant information across different sources.

![Multiple Document Selection](docs/screenshots/Multi-document%20selection.png)

![Multi-Document Research](docs/screenshots/Multi-document%20research.png)

### Additional Screenshots

- [Dashboard View 3](docs/screenshots/Dashboard3.png)
- [Dashboard View 4](docs/screenshots/Dashboard4.png)
- [Multiple Document Selection](docs/screenshots/Multi-document%20selection2.png)
- [Duplicate Detection](docs/screenshots/Duplicate-detection.png)
- [Document Deletion](docs/screenshots/Document%20deletion.png)

## Technology Stack

| Category | Technology |
|---|---|
| Frontend | Next.js, React |
| Backend | Next.js API Routes, TypeScript |
| Styling | Tailwind CSS |
| Local LLM | Gemma 3 (4B) |
| AI Runtime | Ollama |
| Embedding Model | nomic-embed-text |
| Vector Database | ChromaDB |
| Document Processing | PDF Parse, Poppler |
| Visual Understanding | Gemma 3 Multimodal |
| Containerization | Docker, Docker Compose |
| Version Control | Git, GitHub |

## System Architecture

```mermaid
flowchart TD
    U[User] --> UI[Next.js Research Dashboard]

    UI --> UP[Document Upload API]
    UI --> CH[Research Chat API]
    UI --> DM[Document Management API]
    UI --> H[System Health API]

    UP --> V[File Validation and Duplicate Detection]
    V --> P[Document Processing]

    P --> T[PDF Text Extraction]
    P --> I[Visual Content Extraction]

    I --> M[Gemma 3 Visual Analysis]

    T --> C[Text Chunking]
    M --> C

    C --> E[Ollama Embedding Model]
    E --> DB[(ChromaDB Vector Database)]

    CH --> QE[Question Embedding]
    QE --> DB

    DB --> R[Relevant Document Retrieval]
    R --> B[Context and Citation Construction]
    B --> L[Gemma 3 Local LLM]
    L --> A[Answer with Citations]
    A --> UI

    DM --> DB
    H --> DB
    H --> O[Ollama Service]
```

## How It Works

### 1. Document Ingestion

The user uploads a supported PDF or image file. The application validates the file and checks for duplicate uploads.

### 2. Document Processing

The system extracts selectable text from PDFs and processes relevant visual content using a local multimodal language model.

### 3. Text Chunking

Extracted content is divided into smaller overlapping chunks to improve retrieval accuracy.

### 4. Embedding Generation

The nomic-embed-text model converts document chunks into numerical vector representations.

### 5. Vector Storage

ChromaDB stores the embeddings together with document content and associated metadata.

### 6. Semantic Retrieval

When a user submits a question, the system generates a query embedding and retrieves relevant document chunks.

### 7. Answer Generation

The retrieved context is supplied to Gemma 3 to generate a document-grounded answer.

### 8. Citation and Evidence Presentation

The application displays citations and supporting excerpts, allowing users to inspect the retrieved evidence.

## Project Structure

```text
privacy-research-assistant/
├── app/
│   ├── api/
│   │   ├── chat/
│   │   │   └── route.ts
│   │   ├── documents/
│   │   │   └── route.ts
│   │   ├── health/
│   │   │   └── route.ts
│   │   └── upload/
│   │       └── route.ts
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── docs/
│   └── screenshots/
├── public/
├── types/
│   └── pdf-parse.d.ts
├── docker-compose.yml
├── init-db.mjs
├── package.json
├── package-lock.json
├── tsconfig.json
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

Install the following software before running the application:

- Node.js 20.9 or later
- npm
- Git
- Docker with Docker Compose
- Ollama
- Poppler utilities

Poppler must be configured so that the following commands are available in the system PATH:

```bash
pdftoppm -v
pdfimages -v
```

### 1. Clone the Repository

Clone this repository using the URL available under the GitHub Code button.

```bash
git clone <repository-url>
cd privacy-research-assistant
```

### 2. Install Dependencies

```bash
npm ci
```

### 3. Download the Local AI Models

Ensure Ollama is installed and running.

```bash
ollama pull gemma3:4b
ollama pull nomic-embed-text
```

Verify the installed models:

```bash
ollama list
```

### 4. Start ChromaDB

For a fresh installation:

```bash
docker compose up -d
```

The database is configured with persistent storage and a loopback-only host port.

If an existing ChromaDB container is already using port 8000, resolve the container or port conflict before running Docker Compose.

Do not remove existing database volumes unless their contents are no longer required.

### 5. Initialize the Database

```bash
npm run init-db
```

This creates the required research_documents collection if it does not already exist.

### 6. Start the Development Server

```bash
npm run dev
```

Open:

http://127.0.0.1:3000

## Production Build

Run TypeScript validation:

```bash
npm run typecheck
```

Run ESLint:

```bash
npx eslint app
```

Create an optimized production build:

```bash
npm run build
```

Start the production server:

```bash
npm run start
```

## Local Services

| Service | Address |
|---|---|
| Research Assistant | http://127.0.0.1:3000 |
| ChromaDB | http://127.0.0.1:8000 |
| Ollama | http://127.0.0.1:11434 |

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | /api/upload | Upload and index documents |
| POST | /api/chat | Retrieve context and generate answers |
| GET | /api/documents | Retrieve indexed document information |
| DELETE | /api/documents | Delete indexed document content |
| GET | /api/health | Check local service availability |

## Supported Documents

- Text-based PDF documents
- Scanned PDF documents
- Hybrid PDF documents containing text and images
- PNG images
- JPEG images

The current maximum upload size is 10 MB per file.

## Privacy and Security

The application is designed around local processing and reduced reliance on external services.

Implemented measures include:

- Local language model inference
- Local embedding generation
- Local vector database storage
- Loopback-only service configuration
- File type and signature validation
- SHA-256 duplicate detection
- Temporary file cleanup
- Document deletion functionality
- Prompt injection mitigation
- Privacy-conscious error handling
- Restricted rendering of external links and images

These measures reduce unnecessary data exposure but do not guarantee complete security.

The application is intended for local, single-user operation and has not undergone an independent security audit.

## Testing and Validation

The application has been manually tested in a Windows development environment.

| Test | Result |
|---|---|
| PDF upload and indexing | Passed |
| Hybrid PDF processing | Passed |
| Image-based content retrieval | Passed |
| Single-document research | Passed |
| Multi-document research | Passed |
| Citation and evidence display | Passed |
| Duplicate upload detection | Passed |
| Document deletion | Passed |
| Invalid file rejection | Passed |
| Prompt injection test | Passed |
| Database persistence | Passed |
| Service health monitoring | Passed |
| Service offline and recovery | Passed |
| TypeScript validation | Passed |
| Application ESLint validation | Passed |
| Production build | Passed |
| Production functionality | Passed |
| Database initialization | Passed |
| Docker Compose configuration validation | Passed |

## Known Limitations

- AI-generated answers may contain inaccuracies and should be verified using the supporting evidence.
- Processing scanned or image-heavy PDFs may take longer.
- Performance depends on available CPU, RAM, and GPU resources.
- Complex diagrams and low-quality scanned content may not always be interpreted accurately.
- Prompt injection mitigation does not eliminate all possible attacks.
- Document deletion removes indexed content from the active database but does not guarantee secure erasure from backups or exported files.
- ChromaDB 3.5.0 may display a DefaultEmbeddingFunction initialization warning. This was non-blocking during testing because embeddings are generated explicitly using Ollama.
- Docker Compose configuration has been validated, but a complete fresh-installation test is pending.

## Future Improvements

- Advanced retrieval and reranking techniques
- Improved table and diagram extraction
- Document collections and research workspaces
- Persistent conversation history
- Configurable local AI models
- Automated unit and integration testing
- Retrieval accuracy and performance benchmarking
- Enhanced security and privacy evaluation

## Project Objectives

This project demonstrates practical experience in:

- Full-stack software development
- Artificial intelligence integration
- Retrieval-Augmented Generation
- Natural language processing
- Multimodal document processing
- Vector database management
- REST API development
- Docker containerization
- Privacy-focused software architecture

## Author

**Sakuni Siriwardhana**

Computer Engineering Undergraduate  
University of Sri Jayewardenepura, Sri Lanka

## Acknowledgements

This project utilizes open-source technologies including Next.js, React, Ollama, Gemma, ChromaDB, Tailwind CSS, and Poppler.

---

Developed as an individual portfolio project exploring local artificial intelligence, document intelligence, and privacy-first research workflows.
