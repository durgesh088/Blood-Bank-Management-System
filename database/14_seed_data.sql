USE blood_bank_db;

-- 1. Insert Users
INSERT INTO users (full_name, email, password_hash, role, phone)
VALUES 
    ('System Admin', 'admin@bbms.com', 'TEMP_ADMIN_HASH', 'ADMIN', '9000000001'),
    ('Rahul Sharma', 'donor@bbms.com', 'TEMP_DONOR_HASH', 'DONOR', '9000000002'),
    ('City Hospital Admin', 'hospital@bbms.com', 'TEMP_HOSPITAL_HASH', 'HOSPITAL', '9000000003');

-- 2. Insert Donor Profile
INSERT INTO donors (user_id, blood_group, date_of_birth, gender, address, eligibility_status)
SELECT user_id, 'O+', '2002-05-15', 'MALE', 'Calicut', 'ELIGIBLE'
FROM users WHERE email = 'donor@bbms.com';

-- 3. Insert Hospital Profile
INSERT INTO hospitals (user_id, hospital_name, license_number, address, city)
SELECT user_id, 'City General Hospital', 'HOSP-001', 'Medical College Road', 'Calicut'
FROM users WHERE email = 'hospital@bbms.com';

-- 4. Insert Initial Blood Inventory
INSERT INTO blood_inventory (blood_group, units_available)
VALUES 
    ('A+', 10),
    ('A-', 5),
    ('B+', 12),
    ('B-', 4),
    ('AB+', 6),
    ('AB-', 2),
    ('O+', 15),
    ('O-', 8);

-- 5. Insert Campaign
INSERT INTO campaigns (hospital_id, campaign_name, campaign_date, location, description, status)
SELECT hospital_id, 'Annual Blood Donation Drive', '2026-09-15', 'City Hospital Auditorium', 'Community blood donation camp organized by City General Hospital.', 'UPCOMING'
FROM hospitals WHERE license_number = 'HOSP-001';

-- 6. Insert Campaign Participant
INSERT INTO campaign_participants (campaign_id, donor_id)
SELECT c.campaign_id, d.donor_id
FROM campaigns c
JOIN hospitals h ON c.hospital_id = h.hospital_id
JOIN donors d ON d.user_id = (SELECT user_id FROM users WHERE email = 'donor@bbms.com')
WHERE h.license_number = 'HOSP-001'
LIMIT 1;

-- 7. Insert Donation
INSERT INTO donations (donor_id, blood_group, quantity, donation_date, status)
SELECT donor_id, blood_group, 1, '2026-08-01', 'COMPLETED'
FROM donors WHERE user_id = (SELECT user_id FROM users WHERE email = 'donor@bbms.com');

-- 8. Insert Appointment
INSERT INTO appointments (donor_id, appointment_date, appointment_time, location, status)
SELECT donor_id, '2026-09-01', '10:00:00', 'City General Hospital - Blood Bank Center', 'SCHEDULED'
FROM donors WHERE user_id = (SELECT user_id FROM users WHERE email = 'donor@bbms.com');

-- 9. Insert Blood Request
INSERT INTO blood_requests (hospital_id, blood_group, quantity_requested, urgency, status)
SELECT hospital_id, 'O+', 2, 'URGENT', 'PENDING'
FROM hospitals WHERE license_number = 'HOSP-001';

-- 10. Insert Inventory Transaction
INSERT INTO inventory_transactions (blood_group, transaction_type, quantity, reference_id)
SELECT blood_group, 'DONATION', quantity, donation_id
FROM donations
WHERE donor_id = (SELECT donor_id FROM donors WHERE user_id = (SELECT user_id FROM users WHERE email = 'donor@bbms.com'))
LIMIT 1;

-- 11. Insert Notification
INSERT INTO notifications (user_id, message, is_read)
SELECT user_id, 'Thank you for registering as a blood donor with BBMS!', FALSE
FROM users WHERE email = 'donor@bbms.com';
