# Blood Bank Management System (BBMS) - Backend API Documentation

The Blood Bank Management System (BBMS) backend is a Node.js, Express, and MySQL application providing comprehensive REST APIs for user authentication, donor & hospital profiles, blood requests, donation records, inventory transactions, appointments, campaigns, and notifications.

---

## Technical Stack & Infrastructure
- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MySQL (`mysql2/promise` connection pool)
- **Security**: JWT Authentication (`jsonwebtoken`) & Password Hashing (`bcryptjs`)
- **Configuration**: `dotenv` (`.env`)

---

## Comprehensive API Reference

### 1. Authentication APIs

#### `POST /api/auth/register`
- **Method**: `POST`
- **URL**: `/api/auth/register`
- **Authentication**: None (Public)
- **Allowed Roles**: Any (`DONOR`, `HOSPITAL`, `ADMIN`)
- **Request Body**:
  ```json
  {
    "full_name": "John Doe",
    "email": "john@example.com",
    "password": "Password123",
    "role": "DONOR",
    "phone": "9876543210"
  }
  ```
- **Successful Status Code**: `201 Created`
- **Important Error Codes**:
  - `400 Bad Request`: Missing required fields (`full_name`, `email`, `password`, `role`).
  - `409 Conflict`: Email address is already registered.

#### `POST /api/auth/login`
- **Method**: `POST`
- **URL**: `/api/auth/login`
- **Authentication**: None (Public)
- **Allowed Roles**: Any (`DONOR`, `HOSPITAL`, `ADMIN`)
- **Request Body**:
  ```json
  {
    "email": "john@example.com",
    "password": "Password123"
  }
  ```
- **Successful Status Code**: `200 OK`
- **Important Error Codes**:
  - `400 Bad Request`: Missing email or password.
  - `401 Unauthorized`: Invalid credentials or non-existent user.

---

### 2. Donor Profile APIs

#### `GET /api/donors/profile`
- **Method**: `GET`
- **URL**: `/api/donors/profile`
- **Authentication**: JWT Required
- **Allowed Roles**: `DONOR`
- **Successful Status Code**: `200 OK`
- **Important Error Codes**:
  - `401 Unauthorized`: Token missing or invalid.
  - `403 Forbidden`: Authenticated user does not have `DONOR` role.
  - `404 Not Found`: Donor profile not found for authenticated user.

#### `POST /api/donors/profile`
- **Method**: `POST`
- **URL**: `/api/donors/profile`
- **Authentication**: JWT Required
- **Allowed Roles**: `DONOR`
- **Request Body**:
  ```json
  {
    "blood_group": "O+",
    "date_of_birth": "1995-05-15",
    "gender": "MALE",
    "address": "123 Main Street"
  }
  ```
- **Successful Status Code**: `201 Created`
- **Important Error Codes**:
  - `400 Bad Request`: Missing required fields (`blood_group`, `date_of_birth`, `gender`, `address`).
  - `401 Unauthorized`: Token missing or invalid.
  - `403 Forbidden`: Authenticated user does not have `DONOR` role.
  - `409 Conflict`: Donor profile already exists.

---

### 3. Hospital Profile APIs

#### `GET /api/hospitals/profile`
- **Method**: `GET`
- **URL**: `/api/hospitals/profile`
- **Authentication**: JWT Required
- **Allowed Roles**: `HOSPITAL`
- **Successful Status Code**: `200 OK`
- **Important Error Codes**:
  - `401 Unauthorized`: Token missing or invalid.
  - `403 Forbidden`: Authenticated user does not have `HOSPITAL` role.
  - `404 Not Found`: Hospital profile not found for authenticated user.

#### `POST /api/hospitals/profile`
- **Method**: `POST`
- **URL**: `/api/hospitals/profile`
- **Authentication**: JWT Required
- **Allowed Roles**: `HOSPITAL`
- **Request Body**:
  ```json
  {
    "hospital_name": "City General Hospital",
    "license_number": "LIC123456",
    "address": "456 Hospital Road",
    "city": "Calicut"
  }
  ```
- **Successful Status Code**: `201 Created`
- **Important Error Codes**:
  - `400 Bad Request`: Missing required fields (`hospital_name`, `license_number`, `address`, `city`).
  - `401 Unauthorized`: Token missing or invalid.
  - `403 Forbidden`: Authenticated user does not have `HOSPITAL` role.
  - `409 Conflict`: Hospital profile already exists.

---

### 4. Blood Request APIs

#### `GET /api/blood-requests`
- **Method**: `GET`
- **URL**: `/api/blood-requests`
- **Authentication**: JWT Required
- **Allowed Roles**: All authenticated roles (Hospitals view their own requests; other roles view all active requests)
- **Successful Status Code**: `200 OK`
- **Important Error Codes**:
  - `401 Unauthorized`: Token missing or invalid.

#### `POST /api/blood-requests`
- **Method**: `POST`
- **URL**: `/api/blood-requests`
- **Authentication**: JWT Required
- **Allowed Roles**: `HOSPITAL`
- **Request Body**:
  ```json
  {
    "blood_group": "O+",
    "quantity_requested": 5,
    "urgency": "URGENT"
  }
  ```
- **Successful Status Code**: `201 Created`
- **Important Error Codes**:
  - `400 Bad Request`: Invalid blood group, non-positive quantity, or invalid urgency ENUM (`NORMAL`, `URGENT`, `EMERGENCY`).
  - `401 Unauthorized`: Token missing or invalid.
  - `403 Forbidden`: Authenticated user does not have `HOSPITAL` role.
  - `404 Not Found`: Hospital profile not found.

---

### 5. Donation Management APIs

#### `GET /api/donations`
- **Method**: `GET`
- **URL**: `/api/donations`
- **Authentication**: JWT Required
- **Allowed Roles**: All authenticated roles (Donors view their own donations; Hospital/Admin view all)
- **Successful Status Code**: `200 OK`
- **Important Error Codes**:
  - `401 Unauthorized`: Token missing or invalid.

#### `POST /api/donations`
- **Method**: `POST`
- **URL**: `/api/donations`
- **Authentication**: JWT Required
- **Allowed Roles**: `DONOR`
- **Request Body**:
  ```json
  {
    "blood_group": "O+",
    "quantity": 1,
    "donation_date": "2026-08-26"
  }
  ```
- **Successful Status Code**: `201 Created`
- **Important Error Codes**:
  - `400 Bad Request`: Missing `donation_date`, invalid blood group, or non-positive quantity.
  - `401 Unauthorized`: Token missing or invalid.
  - `403 Forbidden`: Authenticated user does not have `DONOR` role.
  - `404 Not Found`: Donor profile not found.

---

### 6. Inventory Management APIs

#### `GET /api/inventory`
- **Method**: `GET`
- **URL**: `/api/inventory`
- **Authentication**: JWT Required
- **Allowed Roles**: All authenticated roles
- **Successful Status Code**: `200 OK`
- **Important Error Codes**:
  - `401 Unauthorized`: Token missing or invalid.

#### `GET /api/inventory/:blood_group`
- **Method**: `GET`
- **URL**: `/api/inventory/:blood_group` (e.g. `/api/inventory/O%2B`)
- **Authentication**: JWT Required
- **Allowed Roles**: All authenticated roles
- **Successful Status Code**: `200 OK`
- **Important Error Codes**:
  - `400 Bad Request`: Invalid blood group parameter format.
  - `401 Unauthorized`: Token missing or invalid.
  - `404 Not Found`: Inventory for blood group not found.

#### `POST /api/inventory/transactions`
- **Method**: `POST`
- **URL**: `/api/inventory/transactions`
- **Authentication**: JWT Required
- **Allowed Roles**: `HOSPITAL`, `ADMIN`
- **Request Body**:
  ```json
  {
    "blood_group": "O+",
    "transaction_type": "DONATION",
    "quantity": 5,
    "reference_id": 1
  }
  ```
- **Successful Status Code**: `201 Created`
- **Important Error Codes**:
  - `400 Bad Request`: Invalid blood group, invalid transaction type (`DONATION`, `REQUEST`), or non-positive quantity.
  - `401 Unauthorized`: Token missing or invalid.
  - `403 Forbidden`: Authenticated user lacks `ADMIN` or `HOSPITAL` role permissions.
  - `409 Conflict`: Insufficient inventory stock available for a `REQUEST` transaction.

---

### 7. Appointment Management APIs

#### `POST /api/appointments`
- **Method**: `POST`
- **URL**: `/api/appointments`
- **Authentication**: JWT Required
- **Allowed Roles**: `DONOR`
- **Request Body**:
  ```json
  {
    "appointment_date": "2026-11-20",
    "appointment_time": "14:00:00",
    "location": "City Blood Bank Center"
  }
  ```
- **Successful Status Code**: `201 Created`
- **Important Error Codes**:
  - `400 Bad Request`: Missing `appointment_date`, `appointment_time`, or `location`.
  - `401 Unauthorized`: Token missing or invalid.
  - `403 Forbidden`: Authenticated user does not have `DONOR` role.
  - `404 Not Found`: Donor profile not found.
  - `409 Conflict`: Active appointment already scheduled at the exact same date and time.

#### `PUT /api/appointments/:id/status`
- **Method**: `PUT`
- **URL**: `/api/appointments/:id/status`
- **Authentication**: JWT Required
- **Allowed Roles**: `DONOR` (for own appointment), `HOSPITAL`, `ADMIN`
- **Request Body**:
  ```json
  {
    "status": "COMPLETED"
  }
  ```
- **Successful Status Code**: `200 OK`
- **Important Error Codes**:
  - `400 Bad Request`: Invalid appointment ID or invalid status ENUM (`SCHEDULED`, `COMPLETED`, `CANCELLED`).
  - `401 Unauthorized`: Token missing or invalid.
  - `403 Forbidden`: User attempt to update an appointment belonging to another user.
  - `404 Not Found`: Appointment ID not found.

---

### 8. Campaign Management APIs

#### `GET /api/campaigns`
- **Method**: `GET`
- **URL**: `/api/campaigns`
- **Authentication**: JWT Required
- **Allowed Roles**: All authenticated roles
- **Successful Status Code**: `200 OK`

#### `GET /api/campaigns/:id`
- **Method**: `GET`
- **URL**: `/api/campaigns/:id`
- **Authentication**: JWT Required
- **Allowed Roles**: All authenticated roles
- **Successful Status Code**: `200 OK`
- **Important Error Codes**:
  - `404 Not Found`: Campaign not found.

#### `POST /api/campaigns`
- **Method**: `POST`
- **URL**: `/api/campaigns`
- **Authentication**: JWT Required
- **Allowed Roles**: `HOSPITAL`
- **Request Body**:
  ```json
  {
    "campaign_name": "Winter Blood Drive 2026",
    "campaign_date": "2026-12-10",
    "location": "Calicut City Center",
    "description": "Annual voluntary blood collection drive."
  }
  ```
- **Successful Status Code**: `201 Created`
- **Important Error Codes**:
  - `400 Bad Request`: Missing required fields (`campaign_name`, `campaign_date`, `location`).
  - `403 Forbidden`: Authenticated user does not have `HOSPITAL` role.

#### `PUT /api/campaigns/:id/status`
- **Method**: `PUT`
- **URL**: `/api/campaigns/:id/status`
- **Authentication**: JWT Required
- **Allowed Roles**: `HOSPITAL` (organizing hospital), `ADMIN`
- **Request Body**:
  ```json
  {
    "status": "ONGOING"
  }
  ```
- **Successful Status Code**: `200 OK`
- **Important Error Codes**:
  - `400 Bad Request`: Invalid status ENUM (`UPCOMING`, `ONGOING`, `COMPLETED`, `CANCELLED`).
  - `403 Forbidden`: Hospital attempting to update another hospital's campaign.
  - `404 Not Found`: Campaign not found.

#### `GET /api/campaigns/:id/participants`
- **Method**: `GET`
- **URL**: `/api/campaigns/:id/participants`
- **Authentication**: JWT Required
- **Allowed Roles**: All authenticated roles
- **Successful Status Code**: `200 OK`
- **Important Error Codes**:
  - `404 Not Found`: Campaign not found.

#### `POST /api/campaigns/:id/participants`
- **Method**: `POST`
- **URL**: `/api/campaigns/:id/participants`
- **Authentication**: JWT Required
- **Allowed Roles**: `DONOR`
- **Successful Status Code**: `201 Created`
- **Important Error Codes**:
  - `403 Forbidden`: Authenticated user does not have `DONOR` role.
  - `404 Not Found`: Campaign or donor profile not found.
  - `409 Conflict`: Donor is already registered for this campaign.

---

### 9. Notification Management APIs

#### `GET /api/notifications`
- **Method**: `GET`
- **URL**: `/api/notifications`
- **Authentication**: JWT Required
- **Allowed Roles**: All authenticated users (returns notifications for `req.user.user_id`)
- **Successful Status Code**: `200 OK`

#### `GET /api/notifications/unread`
- **Method**: `GET`
- **URL**: `/api/notifications/unread`
- **Authentication**: JWT Required
- **Allowed Roles**: All authenticated users
- **Successful Status Code**: `200 OK`

#### `POST /api/notifications`
- **Method**: `POST`
- **URL**: `/api/notifications`
- **Authentication**: JWT Required
- **Allowed Roles**: `HOSPITAL`, `ADMIN`
- **Request Body**:
  ```json
  {
    "target_user_id": 3,
    "message": "Your appointment has been confirmed."
  }
  ```
- **Successful Status Code**: `201 Created`
- **Important Error Codes**:
  - `400 Bad Request`: Missing target user ID or message text.
  - `403 Forbidden`: User does not have `HOSPITAL` or `ADMIN` role.
  - `404 Not Found`: Target user ID not found.

#### `PUT /api/notifications/:id/read`
- **Method**: `PUT`
- **URL**: `/api/notifications/:id/read`
- **Authentication**: JWT Required
- **Allowed Roles**: Notification Owner (`req.user.user_id === notification.user_id`)
- **Successful Status Code**: `200 OK`
- **Important Error Codes**:
  - `403 Forbidden`: User attempt to mark another user's notification as read.
  - `404 Not Found`: Notification ID not found.

#### `PUT /api/notifications/read-all`
- **Method**: `PUT`
- **URL**: `/api/notifications/read-all`
- **Authentication**: JWT Required
- **Allowed Roles**: All authenticated users (updates `is_read = TRUE` for `req.user.user_id`)
- **Successful Status Code**: `200 OK`
