# Blood Bank Management System

The Blood Bank Management System (BBMS) is a full-stack web application designed to manage blood bank operations, donor participation, hospital requests, and administrative oversight. Built with Vanilla JavaScript, Node.js, Express, and MySQL, the system provides role-based portals for donors, hospital administrators, and system admins. It enables management of blood inventory, appointments, collection campaigns, emergency blood requests, and automated notifications.

## Features

### Donor Portal
- Donor registration with 18+ age eligibility validation and authentication
- Profile management for personal and blood group details
- Read-only donation history tracking verified blood contributions
- Appointment scheduling and real-time status tracking
- Campaign discovery and one-click registration
- Notifications for appointment updates and system alerts

### Hospital Portal
- Hospital profile management with licensing and location details
- Blood request submission with urgency levels (Normal, Urgent, Emergency)
- Blood donation campaign creation, execution, and state-machine lifecycle control
- Real-time blood inventory visibility
- Appointment management and donation completion verification
- Notifications for request approvals and campaign updates

### Admin Portal
- System dashboard summarizing global inventory, users, and request metrics
- Comprehensive user account management with transaction-safe deletion capability
- Blood request review, stock availability validation, and automated inventory deduction
- Appointment schedule oversight and status management
- Emergency campaign oversight and cancellation authority
- Real-time blood inventory control and transaction logging
- System-wide administrative controls

## Technology Stack

- **Frontend**: HTML5, Vanilla CSS3, Vanilla JavaScript (ES6+ Fetch API, DOM API, LocalStorage)
- **Backend Runtime & Framework**: Node.js, Express.js
- **Database**: MySQL 8.0 (`mysql2/promise` connection pooling & transactions)
- **Authentication & Security**: JSON Web Tokens (JWT), bcryptjs password hashing
- **Environment Management**: dotenv (`.env` configuration)

## System Architecture

The application follows a client-server architecture:

Frontend (HTML/CSS/JS) → REST API (Express Controllers & Middleware) → MySQL Database

The client handles dynamic UI rendering and state management using the Fetch API and LocalStorage for JWT persistence. The Express backend handles request routing, JWT verification, role-based authorization middleware, input sanitization, and transaction management before querying the MySQL database.

## Database

The relational database is built using MySQL and manages entities including users, donor profiles, hospital profiles, blood inventory units, blood requests, appointments, campaigns, campaign participants, inventory transactions, and notifications. Referential integrity is maintained using foreign keys, constraint checks, and backend database transactions for atomic execution.

## Authentication & Security

- **JWT Authentication**: Stateless authentication using bearer tokens for session persistence.
- **Role-Based Access Control (RBAC)**: Route-level middleware restricting access to `DONOR`, `HOSPITAL`, and `ADMIN` endpoints.
- **Password Hashing**: Passwords stored securely using bcryptjs salted hashes.
- **Age Validation**: Server-side 18+ age verification calculated dynamically from Date of Birth.
- **Environment Isolation**: Database credentials, server ports, and secret keys managed strictly via environment variables.

## Project Structure

- `backend/` — Express server setup, database configuration, API routes, controllers, and authorization middleware.
- `frontend/` — Client-side HTML pages, CSS stylesheets, and modular JavaScript files for Donor, Hospital, and Admin portals.
- `database/` — Modular SQL schema definition files, constraints, and sample seed data scripts.

## Setup

1. **Clone the repository**: Clone the repository to your local system.
2. **Install backend dependencies**: Navigate to `backend/` and run `npm install`.
3. **Configure environment variables**: Copy `.env.example` to `.env` in the root directory and update your MySQL connection credentials and JWT secret.
4. **Set up the MySQL database**: Import the SQL schema scripts from `database/` into your local MySQL server.
5. **Start the backend server**: Run `node server.js` from the `backend/` directory.
6. **Access the application**: Open `frontend/index.html` in your web browser or serve it via a local static web server.

## Testing

The implemented backend APIs, role-based access, database integrity, and major end-to-end workflows were tested and verified successfully.

## Project Status

The current implementation includes functional Donor, Hospital, and Admin portals connected to the existing backend and MySQL database.

## Future Scope

- Integration of an interactive map for locating nearby blood banks and donation centers.
- SMS and email notification gateway integration.
- Analytics reporting and export options for administrative audits.

## Author

Durgesh Kumar

## Screenshots

### Hero Page
![Hero Page](screenshots/hero%20page.png)

### User Dashboard
![User Dashboard](screenshots/user%20dash.png)

### User Appointments
![User Appointments](screenshots/user%20appointments.png)

### Hospital Dashboard
![Hospital Dashboard](screenshots/hospital%20dash.png)

### Blood Inventory
![Blood Inventory](screenshots/inventory.png)

### Hospital Campaign Management
![Hospital Campaign Management](screenshots/hospital%20camp.png)

### Admin Dashboard
![Admin Dashboard](screenshots/admin%20dash.png)

### Admin Management
![Admin Management](screenshots/admin%20management.png)
