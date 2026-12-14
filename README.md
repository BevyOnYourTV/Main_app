# AirConsole

AirConsole is a browser-based local multiplayer platform that turns a TV or desktop browser into a shared game console and mobile browsers into controllers. Players join a session from their phones, choose a game on the main display, and play together without installing a dedicated controller app.

This repository contains the main AirConsole application. The current web client is built with React, TypeScript, and Vite and is being developed as a student project.

## Project structure

```text
root
├─apps
│ ├── console     # the main screen > react
│ ├── controller  # the mobile app  > react
│ └── server      # the backend     > nest.js
├─packages
│ ├── sdk                 # normalize communication between the game, controller and the screen
│ ├── simulator           # TODO
│ ├── server-connector    # handle the implementation of the communication from the front to the server
│ └── spatial-navigation  # implement spatial navigation as described by https://drafts.csswg.org/css-spatial-nav-1/
└─games
  ├── example-game  # example to show how to integrate the sdk and handle communication
  ├── party-game    # TODO
  ├── action-game   # TODO
  └── strategy-game # TODO
```

## Getting started

### Prerequisites

- A current Node.js release
- npm

### Run the web application

```bash
cd apps/web
npm install
npm run dev
```

Vite prints the local development URL after the server starts.

### Run the realtime server

With Node.js 24, from the repository root:

```bash
npm install
cp .env.example .env
npm run build --workspace @platform/sdk
npm run start:dev --workspace server
```

The server uses port `3000` for HTTP and Socket.IO (`/realtime`). Development debugging uses port `9229`. See the [server configuration and ports](apps/server/README.md#environment-and-ports) for `.env` variables and Docker host port mappings.

### Available checks

From `apps/web`:

```bash
npm run lint
npm run build
```

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening an issue or pull request. By participating, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

Security issues must not be reported in a public issue. Follow the private reporting process in [SECURITY.md](SECURITY.md).

## Project status

AirConsole is under active academic development and is not production-ready. Interfaces, architecture, and setup instructions may change as the project evolves.

## License

See [LICENSE](LICENSE) for the repository's license terms.
