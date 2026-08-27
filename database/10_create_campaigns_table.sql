USE blood_bank_db;

CREATE TABLE IF NOT EXISTS campaigns (
    campaign_id INT PRIMARY KEY AUTO_INCREMENT,
    hospital_id INT NOT NULL,
    campaign_name VARCHAR(150) NOT NULL,
    campaign_date DATE NOT NULL,
    location VARCHAR(255) NOT NULL,
    description TEXT,
    status ENUM('UPCOMING', 'ONGOING', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'UPCOMING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (hospital_id) REFERENCES hospitals(hospital_id)
);
