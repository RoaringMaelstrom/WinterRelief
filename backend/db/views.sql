-- Derived totals. Every "received", "remaining" and "volunteer count" in the
-- app comes from these views, which count approved / confirmed rows only.
-- Pending, rejected, declined and withdrawn items never appear here.

-- Approved contributions per location and aid type. Pledges (taka aid types)
-- and donations (piece aid types) never share an aid type.
CREATE OR REPLACE VIEW v_contributions_approved AS
  SELECT location_id, aid_type_id, SUM(amount) AS received
  FROM pledges
  WHERE status = 'approved' AND location_id IS NOT NULL
  GROUP BY location_id, aid_type_id
  UNION ALL
  SELECT location_id, aid_type_id, SUM(quantity) AS received
  FROM donations
  WHERE status = 'approved' AND location_id IS NOT NULL
  GROUP BY location_id, aid_type_id;

-- One row per location and needed aid type.
CREATE OR REPLACE VIEW v_location_aid_progress AS
  SELECT l.location_id, l.relief_type, l.division, l.district, l.area,
         n.aid_type_id, a.name AS aid_type, a.unit,
         n.estimated_amount                                        AS estimated,
         COALESCE(c.received, 0)                                   AS received,
         GREATEST(n.estimated_amount - COALESCE(c.received, 0), 0) AS remaining,
         (COALESCE(c.received, 0) >= n.estimated_amount)           AS is_met
  FROM location_needs n
  JOIN locations l ON l.location_id = n.location_id
  JOIN aid_types a ON a.aid_type_id = n.aid_type_id
  LEFT JOIN v_contributions_approved c
         ON c.location_id = n.location_id AND c.aid_type_id = n.aid_type_id;

-- Volunteer count = confirmed volunteer requests.
CREATE OR REPLACE VIEW v_location_volunteers AS
  SELECT l.location_id, COUNT(vr.join_id) AS volunteer_count
  FROM locations l
  LEFT JOIN volunteer_requests vr
         ON vr.location_id = l.location_id AND vr.status = 'confirmed'
  GROUP BY l.location_id;

-- Approved pledges that name no aid type go to the general fund.
CREATE OR REPLACE VIEW v_general_fund AS
  SELECT COALESCE(SUM(amount), 0) AS total
  FROM pledges
  WHERE status = 'approved' AND aid_type_id IS NULL;
