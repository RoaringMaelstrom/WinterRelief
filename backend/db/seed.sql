-- Demo data. Load after schema.sql, views.sql and triggers.sql into an empty schema.
-- Every account's password is: password123
-- Dates are relative to today so the demo always has past and future volunteering.

INSERT INTO users (user_id, name, email, phone, password_hash, role, account_status) VALUES
  (1, 'Imran Hossain',   'admin@winterrelief.test',  '01711000001', 'scrypt:32768:8:1$2z7BIQNLXAWWyyXB$6babe8449fbd3f0a5a303a6e7c58238876f3083e878c3472afa016059b61c6f809119135c8a5c7209da189000840a45ffd1dabf0a24d5be0cc1d45506ffb2bee', 'admin',     'active'),
  (2, 'Nadia Karim',     'admin2@winterrelief.test', '01711000002', 'scrypt:32768:8:1$2z7BIQNLXAWWyyXB$6babe8449fbd3f0a5a303a6e7c58238876f3083e878c3472afa016059b61c6f809119135c8a5c7209da189000840a45ffd1dabf0a24d5be0cc1d45506ffb2bee', 'admin',     'active'),
  (3, 'Farhana Akter',   'farhana@winterrelief.test','01811000003', 'scrypt:32768:8:1$2z7BIQNLXAWWyyXB$6babe8449fbd3f0a5a303a6e7c58238876f3083e878c3472afa016059b61c6f809119135c8a5c7209da189000840a45ffd1dabf0a24d5be0cc1d45506ffb2bee', 'general',   'active'),
  (4, 'Sabbir Rahman',   'sabbir@winterrelief.test', '01911000004', 'scrypt:32768:8:1$2z7BIQNLXAWWyyXB$6babe8449fbd3f0a5a303a6e7c58238876f3083e878c3472afa016059b61c6f809119135c8a5c7209da189000840a45ffd1dabf0a24d5be0cc1d45506ffb2bee', 'general',   'active'),
  (5, 'Tanvir Hasan',    'tanvir@winterrelief.test', '01611000005', 'scrypt:32768:8:1$2z7BIQNLXAWWyyXB$6babe8449fbd3f0a5a303a6e7c58238876f3083e878c3472afa016059b61c6f809119135c8a5c7209da189000840a45ffd1dabf0a24d5be0cc1d45506ffb2bee', 'volunteer', 'active'),
  (6, 'Mim Akter',       'mim@winterrelief.test',    '01511000006', 'scrypt:32768:8:1$2z7BIQNLXAWWyyXB$6babe8449fbd3f0a5a303a6e7c58238876f3083e878c3472afa016059b61c6f809119135c8a5c7209da189000840a45ffd1dabf0a24d5be0cc1d45506ffb2bee', 'volunteer', 'active'),
  (7, 'Rafi Chowdhury',  'rafi@winterrelief.test',   '01711000007', 'scrypt:32768:8:1$2z7BIQNLXAWWyyXB$6babe8449fbd3f0a5a303a6e7c58238876f3083e878c3472afa016059b61c6f809119135c8a5c7209da189000840a45ffd1dabf0a24d5be0cc1d45506ffb2bee', 'general',   'active'),
  (8, 'Karim Uddin',     'karim@winterrelief.test',  '01811000008', 'scrypt:32768:8:1$2z7BIQNLXAWWyyXB$6babe8449fbd3f0a5a303a6e7c58238876f3083e878c3472afa016059b61c6f809119135c8a5c7209da189000840a45ffd1dabf0a24d5be0cc1d45506ffb2bee', 'general',   'deleted'),
  (9, 'Sadia Islam',     'sadia@winterrelief.test',  '01911000009', 'scrypt:32768:8:1$2z7BIQNLXAWWyyXB$6babe8449fbd3f0a5a303a6e7c58238876f3083e878c3472afa016059b61c6f809119135c8a5c7209da189000840a45ffd1dabf0a24d5be0cc1d45506ffb2bee', 'volunteer', 'active');

-- Location requests: 7 approved (winter, flood and both), 1 pending, 1 rejected.
INSERT INTO location_requests
  (request_id, submitted_by, relief_type, division, district, area, description, people_affected, submitted_on, status, reviewed_by, reviewed_on, remark) VALUES
  (1, 3, 'both',   'Rangpur',   'Kurigram',    'Char Jatrapur', 'River char villages hit by floods in the monsoon and now cut off by fog. Families sleeping without blankets.', 1200, NOW() - INTERVAL 24 DAY, 'approved', 1, NOW() - INTERVAL 23 DAY, NULL),
  (2, 4, 'winter', 'Rangpur',   'Lalmonirhat', 'Tushbhandar',   'Day labourers out of work during the cold wave. Food and warm clothes needed.', 800, NOW() - INTERVAL 22 DAY, 'approved', 2, NOW() - INTERVAL 21 DAY, 'Verified with the union parishad'),
  (3, 5, 'winter', 'Rangpur',   'Panchagarh',  'Tentulia',      'Coldest temperatures in the country this week. Elderly people at risk.', 1500, NOW() - INTERVAL 20 DAY, 'approved', 1, NOW() - INTERVAL 19 DAY, NULL),
  (4, 6, 'winter', 'Rangpur',   'Thakurgaon',  'Ranisankail',   'Tea garden and farm workers in thin housing.', 600, NOW() - INTERVAL 18 DAY, 'approved', 1, NOW() - INTERVAL 17 DAY, NULL),
  (5, 3, 'flood',  'Rangpur',   'Gaibandha',   'Fulchhari Char','Flooded char settlement. Homes washed away, boats are the only access.', 950, NOW() - INTERVAL 16 DAY, 'approved', 2, NOW() - INTERVAL 15 DAY, NULL),
  (6, 4, 'flood',  'Barishal',  'Patuakhali',  'Kalapara',      'Coastal villages under water after the tidal surge. Clean food and medicine are short.', 2100, NOW() - INTERVAL 14 DAY, 'approved', 1, NOW() - INTERVAL 13 DAY, NULL),
  (7, 9, 'flood',  'Sylhet',    'Sunamganj',   'Derai',         'Haor villages cut off by flash floods.', 1750, NOW() - INTERVAL 12 DAY, 'approved', 2, NOW() - INTERVAL 11 DAY, NULL),
  (8, 4, 'winter', 'Rangpur',   'Nilphamari',  'Dimla',         'Cold wave in the north of the district. Many families without blankets.', 900, NOW() - INTERVAL 2 DAY, 'pending', NULL, NULL, NULL),
  (9, 3, 'winter', 'Rangpur',   'Panchagarh',  'Tentulia Sadar','Families near the border crossing.', 300, NOW() - INTERVAL 6 DAY, 'rejected', 1, NOW() - INTERVAL 5 DAY, 'Already covered by the listed Tentulia location');

INSERT INTO location_request_aid (request_id, aid_type_id, estimated_amount) VALUES
  (1, 1, 1500), (1, 2, 1000), (1, 3, 200000), (1, 4, 150000),
  (2, 1, 800),  (2, 3, 150000),
  (3, 2, 1500), (3, 4, 300000), (3, 5, 50000),
  (4, 2, 500),  (4, 3, 80000),
  (5, 3, 250000), (5, 4, 400000), (5, 5, 100000), (5, 1, 600),
  (6, 3, 180000), (6, 4, 220000), (6, 5, 60000),
  (7, 3, 120000), (7, 5, 40000), (7, 2, 300),
  (8, 2, 700), (8, 1, 400),
  (9, 2, 200);

INSERT INTO locations (location_id, request_id, relief_type, division, district, area, description, people_affected, listed_on)
SELECT request_id, request_id, relief_type, division, district, area, description, people_affected, reviewed_on
FROM location_requests WHERE status = 'approved';

INSERT INTO location_needs (location_id, aid_type_id, estimated_amount)
SELECT request_id, aid_type_id, estimated_amount
FROM location_request_aid WHERE request_id BETWEEN 1 AND 7;

-- Pledges (money): approved, pending, rejected and withdrawn, including the general fund.
INSERT INTO pledges (submitted_by, aid_type_id, location_id, amount, submitted_on, status, reviewed_by, reviewed_on, remark) VALUES
  (3, NULL, NULL, 25000,  NOW() - INTERVAL 10 DAY, 'approved', 1, NOW() - INTERVAL 9 DAY, NULL),
  (4, 3,    1,    50000,  NOW() - INTERVAL 9 DAY,  'approved', 2, NOW() - INTERVAL 8 DAY, NULL),
  (5, 4,    3,    120000, NOW() - INTERVAL 8 DAY,  'approved', 1, NOW() - INTERVAL 7 DAY, NULL),
  (6, 3,    4,    80000,  NOW() - INTERVAL 7 DAY,  'approved', 2, NOW() - INTERVAL 6 DAY, 'Need fully covered'),
  (1, NULL, NULL, 10000,  NOW() - INTERVAL 5 DAY,  'approved', 2, NOW() - INTERVAL 4 DAY, NULL),
  (8, NULL, NULL, 15000,  NOW() - INTERVAL 11 DAY, 'approved', 1, NOW() - INTERVAL 10 DAY, NULL),
  (9, 3,    5,    100000, NOW() - INTERVAL 6 DAY,  'approved', 1, NOW() - INTERVAL 5 DAY, NULL),
  (4, 4,    6,    220000, NOW() - INTERVAL 5 DAY,  'approved', 2, NOW() - INTERVAL 4 DAY, 'Shelter need fully covered'),
  (3, 5,    3,    15000,  NOW() - INTERVAL 1 DAY,  'pending',  NULL, NULL, NULL),
  (7, 3,    7,    20000,  NOW() - INTERVAL 1 DAY,  'pending',  NULL, NULL, NULL),
  (4, NULL, NULL, 500000, NOW() - INTERVAL 3 DAY,  'rejected', 1, NOW() - INTERVAL 2 DAY, 'Amount could not be confirmed with the donor'),
  (8, 3,    5,    5000,   NOW() - INTERVAL 4 DAY,  'withdrawn', NULL, NULL, NULL);

-- Donations (clothes and blankets).
INSERT INTO donations (submitted_by, aid_type_id, location_id, quantity, note, submitted_on, status, reviewed_by, reviewed_on, remark) VALUES
  (3, 2, 1,    300, 'New fleece blankets',            NOW() - INTERVAL 9 DAY, 'approved', 1, NOW() - INTERVAL 8 DAY, NULL),
  (4, 1, 2,    120, 'Adult jackets and sweaters',     NOW() - INTERVAL 8 DAY, 'approved', 2, NOW() - INTERVAL 7 DAY, NULL),
  (5, 2, 4,    500, 'Collected by our student club',  NOW() - INTERVAL 6 DAY, 'approved', 1, NOW() - INTERVAL 5 DAY, NULL),
  (9, 2, 7,    120, 'Wool blankets from a mosque committee', NOW() - INTERVAL 5 DAY, 'approved', 1, NOW() - INTERVAL 4 DAY, NULL),
  (6, 1, NULL, 40,  'Children''s clothes, any area',  NOW() - INTERVAL 2 DAY, 'pending',  NULL, NULL, NULL),
  (3, 2, 5,    50,  'Used blankets',                  NOW() - INTERVAL 4 DAY, 'rejected', 1, NOW() - INTERVAL 3 DAY, 'Only new or clean blankets are accepted');

-- Upgrade requests: a pending one, one rejected (can apply again) and the approved ones
-- behind the three seeded volunteers.
INSERT INTO upgrade_requests (submitted_by, submitted_on, status, reviewed_by, reviewed_on, remark) VALUES
  (5, NOW() - INTERVAL 30 DAY, 'approved', 1, NOW() - INTERVAL 29 DAY, NULL),
  (6, NOW() - INTERVAL 30 DAY, 'approved', 2, NOW() - INTERVAL 29 DAY, NULL),
  (9, NOW() - INTERVAL 25 DAY, 'approved', 1, NOW() - INTERVAL 24 DAY, NULL),
  (3, NOW() - INTERVAL 8 DAY,  'rejected', 2, NOW() - INTERVAL 7 DAY,  'Please add a few weeks of pledges or donations first'),
  (7, NOW() - INTERVAL 1 DAY,  'pending',  NULL, NULL, NULL);

-- Volunteer requests, in every state. Only 'confirmed' ones count toward a location.
-- (Inserted so that no volunteer has two open requests for one location.)
INSERT INTO volunteer_requests
  (submitted_by, location_id, volunteer_date, hours, submitted_on, status, reviewed_by, reviewed_on, remark, confirmed_on) VALUES
  (5, 1, CURDATE() - INTERVAL 5 DAY,  4.0, NOW() - INTERVAL 14 DAY, 'confirmed', 1, NOW() - INTERVAL 13 DAY, NULL, NOW() - INTERVAL 12 DAY),
  (6, 1, CURDATE() - INTERVAL 9 DAY,  3.5, NOW() - INTERVAL 16 DAY, 'confirmed', 1, NOW() - INTERVAL 15 DAY, NULL, NOW() - INTERVAL 14 DAY),
  (6, 3, CURDATE() - INTERVAL 2 DAY,  6.0, NOW() - INTERVAL 11 DAY, 'confirmed', 2, NOW() - INTERVAL 10 DAY, NULL, NOW() - INTERVAL 9 DAY),
  (9, 2, CURDATE() - INTERVAL 12 DAY, 3.0, NOW() - INTERVAL 20 DAY, 'confirmed', 1, NOW() - INTERVAL 19 DAY, NULL, NOW() - INTERVAL 18 DAY),
  (5, 2, CURDATE() + INTERVAL 3 DAY,  5.0, NOW() - INTERVAL 5 DAY,  'confirmed', 2, NOW() - INTERVAL 4 DAY,  NULL, NOW() - INTERVAL 3 DAY),
  (6, 6, CURDATE() + INTERVAL 10 DAY, 4.0, NOW() - INTERVAL 2 DAY,  'approved',  1, NOW() - INTERVAL 1 DAY,  NULL, NULL),
  (6, 4, CURDATE() + INTERVAL 5 DAY,  4.0, NOW() - INTERVAL 1 DAY,  'pending',   NULL, NULL, NULL, NULL),
  (9, 7, CURDATE() + INTERVAL 4 DAY,  2.5, NOW() - INTERVAL 3 DAY,  'declined',  2, NOW() - INTERVAL 2 DAY,  NULL, NULL),
  (5, 5, CURDATE() + INTERVAL 7 DAY,  8.0, NOW() - INTERVAL 3 DAY,  'rejected',  2, NOW() - INTERVAL 2 DAY,  'The Fulchhari team is full that week', NULL);

-- Certificates are not seeded: they are issued automatically when a volunteer opens their account.
