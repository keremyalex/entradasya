CREATE USER auth_user WITH PASSWORD 'auth_pass';
CREATE DATABASE auth_db OWNER auth_user;

CREATE USER events_user WITH PASSWORD 'events_pass';
CREATE DATABASE events_db OWNER events_user;

CREATE USER orders_user WITH PASSWORD 'orders_pass';
CREATE DATABASE orders_db OWNER orders_user;

CREATE USER payments_user WITH PASSWORD 'payments_pass';
CREATE DATABASE payments_db OWNER payments_user;

CREATE USER tickets_user WITH PASSWORD 'tickets_pass';
CREATE DATABASE tickets_db OWNER tickets_user;

CREATE USER checkin_user WITH PASSWORD 'checkin_pass';
CREATE DATABASE checkin_db OWNER checkin_user;
