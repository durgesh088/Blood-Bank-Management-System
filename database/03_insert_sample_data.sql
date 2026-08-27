USE blood_bank_db;

INSERT INTO users (full_name, email, password_hash, role, phone)
VALUES ('Test Admin', 'admin@test.com', 'TEMP_HASH_FOR_DEVELOPMENT', 'ADMIN', '9999999999');
