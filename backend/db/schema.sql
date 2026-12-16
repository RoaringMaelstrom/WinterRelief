-- WinterRelief schema (MariaDB 10.4+ / MySQL 8).
-- Load into an existing, selected database:
--   mysql -u root -e "CREATE DATABASE IF NOT EXISTS winterrelief"
--   mysql -u root winterrelief < database/schema.sql
--   mysql -u root winterrelief < database/views.sql
--   mysql -u root winterrelief < database/triggers.sql
-- or run `python -m flask --app app init-db` from apps/api.
-- Re-running drops and recreates every table (all data is lost).
--
-- Five kinds of submission share one review cycle: location_requests, pledges,
-- donations, upgrade_requests and volunteer_requests. They all carry
--   status, submitted_by, submitted_on, reviewed_by, reviewed_on, remark.
-- Volunteer requests add one more step (confirmed / declined by the volunteer).

ALTER DATABASE CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;

SET FOREIGN_KEY_CHECKS = 0;
DROP VIEW IF EXISTS v_general_fund, v_location_volunteers, v_location_aid_progress, v_contributions_approved;
DROP TABLE IF EXISTS certificates, volunteer_requests, upgrade_requests, donations, pledges,
  location_needs, locations, location_request_aid, location_requests, aid_types, users;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------- users
-- Everyone who logs in. A deleted account keeps its row (status 'deleted') so
-- its approved pledges, donations and certificates stay in the records.
CREATE TABLE users (
  user_id        INT AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  email          VARCHAR(255) NOT NULL UNIQUE,
  phone          VARCHAR(20)  NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,
  role           ENUM('general','volunteer','admin') NOT NULL DEFAULT 'general',
  account_status ENUM('active','deleted') NOT NULL DEFAULT 'active',
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_users_role_status (role, account_status)
);

-- ------------------------------------------------------------ aid_types
-- Clothes and Blankets are counted in pieces; Food, Shelter, Medicine in taka.
CREATE TABLE aid_types (
  aid_type_id INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(30) NOT NULL UNIQUE,
  unit        ENUM('pieces','taka') NOT NULL
);
INSERT INTO aid_types (aid_type_id, name, unit) VALUES
  (1, 'Clothes', 'pieces'), (2, 'Blankets', 'pieces'),
  (3, 'Food', 'taka'), (4, 'Shelter', 'taka'), (5, 'Medicine', 'taka');

-- ----------------------------------------------------- location_requests
CREATE TABLE location_requests (
  request_id      INT AUTO_INCREMENT PRIMARY KEY,
  submitted_by    INT NOT NULL,
  relief_type     ENUM('winter','flood','both') NOT NULL,
  division        VARCHAR(50)   NOT NULL,
  district        VARCHAR(50)   NOT NULL,
  area            VARCHAR(100)  NOT NULL,
  description     VARCHAR(1000) NOT NULL,
  people_affected INT NOT NULL,
  submitted_on    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status          ENUM('pending','approved','rejected','withdrawn') NOT NULL DEFAULT 'pending',
  reviewed_by     INT NULL,
  reviewed_on     DATETIME NULL,
  remark          VARCHAR(500) NULL,
  FOREIGN KEY (submitted_by) REFERENCES users(user_id),
  FOREIGN KEY (reviewed_by)  REFERENCES users(user_id),
  CONSTRAINT chk_lr_people   CHECK (people_affected > 0),
  CONSTRAINT chk_lr_reviewed CHECK ((status IN ('pending','withdrawn') AND reviewed_by IS NULL AND reviewed_on IS NULL)
                                 OR (status IN ('approved','rejected') AND reviewed_by IS NOT NULL AND reviewed_on IS NOT NULL)),
  CONSTRAINT chk_lr_remark   CHECK (status <> 'rejected' OR (remark IS NOT NULL AND CHAR_LENGTH(TRIM(remark)) > 0)),
  CONSTRAINT chk_lr_self     CHECK (reviewed_by IS NULL OR reviewed_by <> submitted_by),
  INDEX idx_lr_queue (status, submitted_on)
);

-- Location Request "asks for" Aid Type (M:N, with the estimated amount).
CREATE TABLE location_request_aid (
  request_id       INT NOT NULL,
  aid_type_id      INT NOT NULL,
  estimated_amount DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (request_id, aid_type_id),
  FOREIGN KEY (request_id)  REFERENCES location_requests(request_id),
  FOREIGN KEY (aid_type_id) REFERENCES aid_types(aid_type_id),
  CONSTRAINT chk_lra_amount CHECK (estimated_amount > 0)
);

-- ------------------------------------------------------------- locations
-- Created when an admin approves a location request (1:1 through request_id).
CREATE TABLE locations (
  location_id     INT AUTO_INCREMENT PRIMARY KEY,
  request_id      INT NOT NULL UNIQUE,
  relief_type     ENUM('winter','flood','both') NOT NULL,
  division        VARCHAR(50)   NOT NULL,
  district        VARCHAR(50)   NOT NULL,
  area            VARCHAR(100)  NOT NULL,
  description     VARCHAR(1000) NOT NULL,
  people_affected INT NOT NULL,
  listed_on       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (request_id) REFERENCES location_requests(request_id),
  CONSTRAINT uq_location_area UNIQUE (division, district, area),
  CONSTRAINT chk_loc_people CHECK (people_affected > 0),
  INDEX idx_loc_relief (relief_type, district)
);

-- Location "needs" Aid Type (M:N, with the estimated amount).
CREATE TABLE location_needs (
  location_id      INT NOT NULL,
  aid_type_id      INT NOT NULL,
  estimated_amount DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (location_id, aid_type_id),
  FOREIGN KEY (location_id) REFERENCES locations(location_id),
  FOREIGN KEY (aid_type_id) REFERENCES aid_types(aid_type_id),
  CONSTRAINT chk_ln_amount CHECK (estimated_amount > 0)
);

-- --------------------------------------------------------------- pledges
-- aid_type_id NULL = the general fund. A pledge may name a location only
-- together with an aid type (it counts toward a need only with both).
CREATE TABLE pledges (
  pledge_id    INT AUTO_INCREMENT PRIMARY KEY,
  submitted_by INT NOT NULL,
  aid_type_id  INT NULL,
  location_id  INT NULL,
  amount       DECIMAL(12,2) NOT NULL,
  submitted_on DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status       ENUM('pending','approved','rejected','withdrawn') NOT NULL DEFAULT 'pending',
  reviewed_by  INT NULL,
  reviewed_on  DATETIME NULL,
  remark       VARCHAR(500) NULL,
  FOREIGN KEY (submitted_by) REFERENCES users(user_id),
  FOREIGN KEY (aid_type_id)  REFERENCES aid_types(aid_type_id),
  FOREIGN KEY (location_id)  REFERENCES locations(location_id),
  FOREIGN KEY (reviewed_by)  REFERENCES users(user_id),
  CONSTRAINT chk_p_amount   CHECK (amount > 0),
  CONSTRAINT chk_p_fund     CHECK (aid_type_id IS NOT NULL OR location_id IS NULL),
  CONSTRAINT chk_p_reviewed CHECK ((status IN ('pending','withdrawn') AND reviewed_by IS NULL AND reviewed_on IS NULL)
                                OR (status IN ('approved','rejected') AND reviewed_by IS NOT NULL AND reviewed_on IS NOT NULL)),
  CONSTRAINT chk_p_remark   CHECK (status <> 'rejected' OR (remark IS NOT NULL AND CHAR_LENGTH(TRIM(remark)) > 0)),
  CONSTRAINT chk_p_self     CHECK (reviewed_by IS NULL OR reviewed_by <> submitted_by),
  INDEX idx_p_queue (status, submitted_on)
);

-- ------------------------------------------------------------- donations
-- Clothes or Blankets only (a piece-counted aid type; checked in Flask).
CREATE TABLE donations (
  donation_id  INT AUTO_INCREMENT PRIMARY KEY,
  submitted_by INT NOT NULL,
  aid_type_id  INT NOT NULL,
  location_id  INT NULL,
  quantity     INT NOT NULL,
  note         VARCHAR(500) NULL,
  submitted_on DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status       ENUM('pending','approved','rejected','withdrawn') NOT NULL DEFAULT 'pending',
  reviewed_by  INT NULL,
  reviewed_on  DATETIME NULL,
  remark       VARCHAR(500) NULL,
  FOREIGN KEY (submitted_by) REFERENCES users(user_id),
  FOREIGN KEY (aid_type_id)  REFERENCES aid_types(aid_type_id),
  FOREIGN KEY (location_id)  REFERENCES locations(location_id),
  FOREIGN KEY (reviewed_by)  REFERENCES users(user_id),
  CONSTRAINT chk_d_qty      CHECK (quantity > 0),
  CONSTRAINT chk_d_reviewed CHECK ((status IN ('pending','withdrawn') AND reviewed_by IS NULL AND reviewed_on IS NULL)
                                OR (status IN ('approved','rejected') AND reviewed_by IS NOT NULL AND reviewed_on IS NOT NULL)),
  CONSTRAINT chk_d_remark   CHECK (status <> 'rejected' OR (remark IS NOT NULL AND CHAR_LENGTH(TRIM(remark)) > 0)),
  CONSTRAINT chk_d_self     CHECK (reviewed_by IS NULL OR reviewed_by <> submitted_by),
  INDEX idx_d_queue (status, submitted_on)
);

-- ------------------------------------------------------ upgrade_requests
-- A general user asking to become a volunteer. Approving it sets users.role.
CREATE TABLE upgrade_requests (
  upgrade_id   INT AUTO_INCREMENT PRIMARY KEY,
  submitted_by INT NOT NULL,
  submitted_on DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status       ENUM('pending','approved','rejected','withdrawn') NOT NULL DEFAULT 'pending',
  reviewed_by  INT NULL,
  reviewed_on  DATETIME NULL,
  remark       VARCHAR(500) NULL,
  -- Equals submitted_by only while pending; UNIQUE ignores NULLs, so a user can
  -- have at most one pending upgrade request but may apply again after a rejection.
  pending_user_id INT GENERATED ALWAYS AS (CASE WHEN status = 'pending' THEN submitted_by END) STORED,
  FOREIGN KEY (submitted_by) REFERENCES users(user_id),
  FOREIGN KEY (reviewed_by)  REFERENCES users(user_id),
  CONSTRAINT uq_ur_one_pending UNIQUE (pending_user_id),
  CONSTRAINT chk_ur_reviewed CHECK ((status IN ('pending','withdrawn') AND reviewed_by IS NULL AND reviewed_on IS NULL)
                                 OR (status IN ('approved','rejected') AND reviewed_by IS NOT NULL AND reviewed_on IS NOT NULL)),
  CONSTRAINT chk_ur_remark   CHECK (status <> 'rejected' OR (remark IS NOT NULL AND CHAR_LENGTH(TRIM(remark)) > 0)),
  CONSTRAINT chk_ur_self     CHECK (reviewed_by IS NULL OR reviewed_by <> submitted_by),
  INDEX idx_ur_queue (status, submitted_on)
);

-- ---------------------------------------------------- volunteer_requests
-- pending -> approved | rejected (admin), approved -> confirmed | declined (volunteer).
-- Only 'confirmed' raises a location's volunteer count. 'withdrawn' is used when
-- the volunteer role is removed or the account is deleted.
CREATE TABLE volunteer_requests (
  join_id        INT AUTO_INCREMENT PRIMARY KEY,
  submitted_by   INT NOT NULL,
  location_id    INT NOT NULL,
  volunteer_date DATE NOT NULL,
  hours          DECIMAL(4,1) NOT NULL,
  submitted_on   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status         ENUM('pending','approved','confirmed','declined','rejected','withdrawn')
                 NOT NULL DEFAULT 'pending',
  reviewed_by    INT NULL,
  reviewed_on    DATETIME NULL,
  remark         VARCHAR(500) NULL,
  confirmed_on   DATETIME NULL,
  FOREIGN KEY (submitted_by) REFERENCES users(user_id),
  FOREIGN KEY (location_id)  REFERENCES locations(location_id),
  FOREIGN KEY (reviewed_by)  REFERENCES users(user_id),
  CONSTRAINT chk_vr_hours     CHECK (hours > 0 AND hours <= 24),
  CONSTRAINT chk_vr_reviewed  CHECK ((status = 'pending' AND reviewed_by IS NULL AND reviewed_on IS NULL)
                                  OR status = 'withdrawn'
                                  OR (status IN ('approved','rejected','confirmed','declined')
                                      AND reviewed_by IS NOT NULL AND reviewed_on IS NOT NULL)),
  CONSTRAINT chk_vr_remark    CHECK (status <> 'rejected' OR (remark IS NOT NULL AND CHAR_LENGTH(TRIM(remark)) > 0)),
  CONSTRAINT chk_vr_self      CHECK (reviewed_by IS NULL OR reviewed_by <> submitted_by),
  CONSTRAINT chk_vr_confirmed CHECK (status <> 'confirmed' OR confirmed_on IS NOT NULL),
  INDEX idx_vr_queue (status, submitted_on),
  INDEX idx_vr_user_location (submitted_by, location_id)
);

-- ---------------------------------------------------------- certificates
-- Issued for a confirmed volunteer request once its date has passed.
-- Keeps its own copy of the date and hours.
CREATE TABLE certificates (
  certificate_id INT AUTO_INCREMENT PRIMARY KEY,
  join_id        INT NOT NULL UNIQUE,
  volunteer_date DATE NOT NULL,
  hours_helped   DECIMAL(4,1) NOT NULL,
  issued_on      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (join_id) REFERENCES volunteer_requests(join_id)
);
