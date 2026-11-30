# Nagara

## 1. Project overview

Nagara is a working prototype for keeping household product details together. It is designed for people in India who want one place to record the appliances and electronics they own, when they bought them, and what they know about the warranty or a repair.

Receipts, warranty dates, product serial numbers, and repair notes can be difficult to find when they are needed. Nagara helps keep those details organised in one local application.

Adding a product to Nagara records it in this app only. It does **not** register the product with its manufacturer or verify a warranty with the manufacturer.

## 2. Features currently implemented

- Add, view, edit, and delete household products in Nagara.
- Record a product's name, brand, category, purchase date, warranty duration, serial number, and price.
- Calculate and display warranty end dates and whether a warranty is active, ending soon, or expired.
- Create repair requests for a saved product or for an unlisted product.
- Change a repair's tracking status and view its status history.
- Ask the rule-based Nagara assistant about saved household products and warranties.
- View clearly labelled fictional demo service-centre listings.
- Save products and repair information in a local SQLite database.
- Keep that database in a Docker named volume so it survives normal container restarts and `docker compose down`.

The optional voice button on the product form uses browser speech recognition to enter a product name where supported. It is not a full voice-based registration workflow.

## 3. Technology stack

- **React** builds the screens and interactive parts of the website.
- **TypeScript** helps catch mistakes in the frontend code while it is being built.
- **Node.js** runs the backend JavaScript application.
- **Express** handles requests from the website, validates data, and provides the API.
- **SQLite** stores products, repair requests, and repair-status history in a local database file.
- **Docker Compose** builds and runs the frontend and backend services together.
- **Nginx** serves the built website and forwards its `/api` requests to the backend.

## 4. Prerequisites

You need:

1. **Docker Desktop** on Windows or macOS, or **Docker Engine** with the Docker Compose plugin on Linux.
2. An internet connection for the first build so Docker can download its base images and dependencies.
3. A web browser.

You do **not** need to install Node.js or npm on your computer. Docker installs and runs the application dependencies inside its build containers.

## 5. How to run Nagara

### Download or clone the repository

After the project has been published on GitHub, either download its ZIP file from GitHub and extract it, or clone it in a terminal:

```bash
git clone https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
cd YOUR-REPOSITORY
```

Replace `YOUR-USERNAME` and `YOUR-REPOSITORY` with the actual GitHub account and repository name. The clone command is a template until the repository URL is known.

### Start the application

1. Open Docker Desktop, or start Docker Engine on Linux, and wait until Docker is ready.
2. Open a terminal in the project folder. This is the folder containing `docker-compose.yml`. If the folder is named `Nagara` and your terminal is in its parent folder, for example, run:

   ```bash
   cd Nagara
   ```

3. Build and start the application:

   ```bash
   docker compose up --build
   ```

   The first build may take a few minutes. Docker downloads the required images and installs the project dependencies inside the images. Compose waits for the backend health check before starting the website.

4. When the services have started, open [http://localhost:8080](http://localhost:8080/) in your browser.

The terminal shows service logs while this command is running. Keep it open while using Nagara. To run the application in the background instead, use `docker compose up --build -d`.

## 6. How to stop and restart

These commands must be run from the project folder containing `docker-compose.yml`.

- **Stop the containers but keep them and the database volume:**

  ```bash
  docker compose stop
  ```

- **Start those stopped containers again:**

  ```bash
  docker compose start
  ```

- **Restart the running containers:**

  ```bash
  docker compose restart
  ```

- **Stop and remove the containers and Compose network, but keep the database volume:**

  ```bash
  docker compose down
  ```

- **Start the application again after `docker compose down`:**

  ```bash
  docker compose up --build
  ```

**Important:** Do not run `docker compose down -v` if you want to keep your saved products and repairs. The `-v` option deletes the named database volume and its data.

Stopping or removing containers is different from deleting the database volume. The data is in the volume, not in the temporary application containers.

## 7. Data storage and privacy

- Nagara stores product, warranty, repair, and repair-status information in SQLite.
- In Docker, the database directory is `/data` inside the API container and is backed by the Compose named volume declared as `nagara-data`.
- Data survives normal container restarts and `docker compose down`. Removing the volume with `docker compose down -v` deletes it.
- Data stays on the computer running Nagara. It is not synchronised to an online account or to other devices.
- Nagara currently has no login, user accounts, or separation between multiple households using the same installation.
- The database is not encrypted, and Nagara does not make automatic backups. Keep the computer and its Docker data secure, and arrange your own backups if the information matters to you.
- Do not use this prototype to store passwords, API keys, or other secrets.

## 8. Current limitations and demo disclosures

- Service-centre names, areas, and phone numbers are fictional demo data. They are labelled in the application and are not real contact details. Do not call the listed numbers.
- Nagara does not contact service centres or submit service requests to them.
- Repair statuses are tracking labels inside Nagara only; changing a status does not mean a real centre has acknowledged or worked on a repair.
- The household assistant is rule-based. It is not connected to an external AI model or AI API, and its suggestions may not cover every situation.
- Assistant conversations are not saved.
- Nagara does not check warranty coverage with manufacturers or another external service in real time. Warranty dates are calculated from the information entered by the user.
- There are no user accounts or cloud synchronisation.
- Optional product-name speech input depends on browser support and microphone permission. Full voice-based product registration is not implemented.

## 9. Project structure

```text
Nagara/
├── .env.example
├── .gitignore
├── docker-compose.yml
├── README.md
├── backend/
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── package.json
│   ├── package-lock.json
│   ├── src/
│   │   ├── advice.js
│   │   ├── assistant.js
│   │   ├── catalog.js
│   │   ├── centres.js
│   │   ├── dates.js
│   │   ├── index.js
│   │   └── storage.js
│   └── test/
│       └── api.test.js
└── frontend/
    ├── .dockerignore
    ├── Dockerfile
    ├── index.html
    ├── nginx.conf
    ├── package.json
    ├── package-lock.json
    ├── tsconfig.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── api.ts
        ├── domain.ts
        ├── main.tsx
        ├── styles.css
        └── types.ts
```

- `backend/src/` contains the API, local assistant and advice rules, product categories, demo listings, date helpers, and SQLite storage.
- `backend/test/` contains backend API and persistence tests.
- `frontend/src/` contains the React application, API client, types, and styles.
- Each service has a `Dockerfile` and package lockfile. Compose uses these to build the services without installing Node.js on the host computer.
- `frontend/nginx.conf` serves the website and forwards API traffic to the backend.
- `.env.example` documents optional settings for running the API directly outside Docker. It does not contain API keys.
- `.gitignore` excludes local dependencies, build output, and SQLite database files from normal Git additions.

## 10. Troubleshooting

### Docker is not running

Open Docker Desktop and wait for it to finish starting. On Linux, start Docker Engine using the instructions for your system. Then check that Compose is available:

```bash
docker compose version
```

### Port 8080 is already in use

Another application may already be using port 8080. Stop that application and try again. Alternatively, change the host-side port in `docker-compose.yml` from `8080:80` to an unused port, such as `8081:80`, then open `http://localhost:8081`. Keep the container-side port `80` unchanged.

### Containers fail to start

Check their status:

```bash
docker compose ps
```

Read recent logs for both services:

```bash
docker compose logs --tail=100
```

For one service at a time:

```bash
docker compose logs --tail=100 api
docker compose logs --tail=100 web
```

If Docker reports an image or package download error, check your internet connection and try the start command again.

### The application does not load

1. Confirm Docker is running.
2. From the project folder, run `docker compose ps` and check that `api` is healthy and `web` is running.
3. Check `docker compose logs --tail=100`.
4. Try [http://localhost:8080](http://localhost:8080/) again. The API health check can also be viewed at [http://localhost:8080/api/health](http://localhost:8080/api/health).

### Restart the application

To restart existing containers without deleting the database volume, run:

```bash
docker compose restart
```

If the containers were removed with `docker compose down`, start them again with:

```bash
docker compose up --build
```

## 11. Roadmap

These are planned improvements, not features currently available:

- AI-powered voice interaction.
- Full voice-based product registration.
- Warranty document uploads and information extraction.
- Real service-centre integrations.
- Service request integrations.
- Notifications and reminders.
- Household sharing and multiple users.
- Cloud synchronisation.
- Secure authentication and authorisation.

## 12. Prototype disclaimer

Nagara is a working prototype built to demonstrate the concept and core household ownership workflows. It is not yet a production-ready consumer service. Its assistant suggestions, warranty dates, and repair tracking should not be treated as confirmation from a manufacturer or service provider.

## 13. Contribution and feedback

Feedback and suggestions are welcome. Once the GitHub repository is published, please open an issue to describe an idea or problem. If you are comfortable contributing code, you can submit a pull request.

When reporting a problem, include the steps to reproduce it and relevant Docker logs. Do not post private product serial numbers, household details, or database files in an issue.

## 14. License

No license has been selected for this project. No license file is currently included, so reuse permissions have not been granted. Please contact the project owner before copying, modifying, or distributing this project.
