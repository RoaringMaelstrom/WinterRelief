-- Database-level guards for the review cycle and the volunteer-request rule.
-- Load after schema.sql. Uses DELIMITER, so load it with the mysql client or
-- `python -m flask --app app init-db` (which understands DELIMITER).

DELIMITER //

-- A decided (approved / rejected) or withdrawn item never changes status again,
-- so nothing can go back to pending, even outside the app.
CREATE TRIGGER trg_location_requests_status BEFORE UPDATE ON location_requests
FOR EACH ROW
BEGIN
  IF OLD.status <> 'pending' AND NEW.status <> OLD.status THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A reviewed or withdrawn location request cannot change status.';
  END IF;
END//

CREATE TRIGGER trg_pledges_status BEFORE UPDATE ON pledges
FOR EACH ROW
BEGIN
  IF OLD.status <> 'pending' AND NEW.status <> OLD.status THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A reviewed or withdrawn pledge cannot change status.';
  END IF;
END//

CREATE TRIGGER trg_donations_status BEFORE UPDATE ON donations
FOR EACH ROW
BEGIN
  IF OLD.status <> 'pending' AND NEW.status <> OLD.status THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A reviewed or withdrawn donation cannot change status.';
  END IF;
END//

CREATE TRIGGER trg_upgrade_requests_status BEFORE UPDATE ON upgrade_requests
FOR EACH ROW
BEGIN
  IF OLD.status <> 'pending' AND NEW.status <> OLD.status THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A reviewed or withdrawn upgrade request cannot change status.';
  END IF;
END//

-- Volunteer requests: pending -> approved | rejected | withdrawn,
-- approved -> confirmed | declined | withdrawn, confirmed -> withdrawn. Nothing else.
CREATE TRIGGER trg_volunteer_requests_status BEFORE UPDATE ON volunteer_requests
FOR EACH ROW
BEGIN
  IF NEW.status <> OLD.status AND NOT (
       (OLD.status = 'pending'   AND NEW.status IN ('approved', 'rejected', 'withdrawn'))
    OR (OLD.status = 'approved'  AND NEW.status IN ('confirmed', 'declined', 'withdrawn'))
    OR (OLD.status = 'confirmed' AND NEW.status = 'withdrawn')
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'That volunteer request status change is not allowed.';
  END IF;
END//

-- A volunteer cannot have two open requests for the same location. Open means
-- pending, or approved / confirmed with a date that has not passed yet (a
-- finished, confirmed day does not stop them volunteering there again).
CREATE TRIGGER trg_volunteer_requests_one_open BEFORE INSERT ON volunteer_requests
FOR EACH ROW
BEGIN
  IF EXISTS (
    SELECT 1 FROM volunteer_requests vr
    WHERE vr.submitted_by = NEW.submitted_by
      AND vr.location_id = NEW.location_id
      AND (vr.status = 'pending'
           OR (vr.status IN ('approved', 'confirmed') AND vr.volunteer_date >= CURDATE()))
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'You already have an open request for this location.';
  END IF;
END//

DELIMITER ;
