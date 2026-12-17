CREATE TABLE IF NOT EXISTS counts (
    day TEXT NOT NULL,
    event TEXT NOT NULL CHECK (event IN
        ('first','active','return','engaged','demo','explore','youtube','rss','email')),
    total INTEGER NOT NULL CHECK (total > 0),
    PRIMARY KEY (day, event)
) WITHOUT ROWID;
