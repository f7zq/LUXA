# LUXA content export: schema note

Source: staging project `apzpclgbypniyso` (LUXA-staging), schema `app`, read-only export on 2026-12-05.
One JSON file per table, an array of row objects, columns exactly as in the database.
The `fts` columns (generated tsvector) are not exported; the database rebuilds them on insert.

| table | rows | primary key | file |
| --- | --- | --- | --- |
| app.learn_content | 3111 | item_id | `learn_content.json` |
| app.learn_path | 3111 | activity_id | `learn_path.json` |
| app.dictionary | 2977 | word_en | `dictionary.json` |
| app.library_items | 1 | id | `library_items.json` |
| app.bus_words | 272 | category, word | `bus_words.json` |
| app.games | 10 | id | `games.json` |
| app.daily_questions | 1 | day | `daily_questions.json` |
| app.success_stories | 1 | id | `success_stories.json` |
| app.events | 6 | id | `events.json` |
| app.settings_text | 45 | key | `settings_text.json` |

## Columns

### app.learn_content

| column | type | null | default |
| --- | --- | --- | --- |
| item_id | text | no |  |
| ctype | text | no |  |
| level | text | no |  |
| ord | numeric | YES |  |
| payload | jsonb | no |  |

### app.learn_path

| column | type | null | default |
| --- | --- | --- | --- |
| activity_id | text | no |  |
| level | text | no |  |
| unit | text | no |  |
| path_order | numeric | no |  |
| requires | text | YES |  |
| mandatory | boolean | no | true |

### app.dictionary

| column | type | null | default |
| --- | --- | --- | --- |
| word_en | text | no |  |
| word_ar | text | no | ''::text |
| pos | text | no | ''::text |
| ipa | text | no | ''::text |
| level | text | no | ''::text |
| theme | text | no | ''::text |
| ar_expl | text | no | ''::text |
| def_en | text | no | ''::text |
| examples | jsonb | no | '[]'::jsonb |
| source_item | text | YES |  |
| updated_at | timestamp with time zone | no | now() |

### app.library_items

| column | type | null | default |
| --- | --- | --- | --- |
| id | bigint | no | nextval('app.library_items_id_seq'::regclass) |
| kind | text | no |  |
| slug | text | no |  |
| title_ar | text | no |  |
| title_en | text | no | ''::text |
| level | text | no | 'A1'::text |
| minutes | integer | no | 3 |
| body_ar | text | no | ''::text |
| body_en | text | no | ''::text |
| published_at | timestamp with time zone | YES |  |
| created_by | uuid | YES |  |
| created_at | timestamp with time zone | no | now() |
| updated_at | timestamp with time zone | no | now() |

### app.bus_words

| column | type | null | default |
| --- | --- | --- | --- |
| category | text | no |  |
| word | text | no |  |

### app.games

| column | type | null | default |
| --- | --- | --- | --- |
| id | text | no |  |
| title | text | no |  |
| title_en | text | no |  |
| category | text | no |  |
| ord | integer | no |  |
| free | boolean | no | true |
| min_level | integer | no | 0 |

### app.daily_questions

| column | type | null | default |
| --- | --- | --- | --- |
| day | date | no |  |
| question | text | no |  |
| options | jsonb | no |  |
| answer | integer | no |  |
| created_by | uuid | YES |  |
| created_at | timestamp with time zone | no | now() |

### app.success_stories

| column | type | null | default |
| --- | --- | --- | --- |
| id | bigint | no | nextval('app.success_stories_id_seq'::regclass) |
| author | uuid | no |  |
| title | text | no |  |
| body | text | no |  |
| approved | boolean | no | false |
| approved_by | uuid | YES |  |
| created_at | timestamp with time zone | no | now() |

### app.events

| column | type | null | default |
| --- | --- | --- | --- |
| id | bigint | no | nextval('app.events_id_seq'::regclass) |
| kind | text | no |  |
| title | text | no |  |
| body | text | no | ''::text |
| metric | text | no | 'xp'::text |
| goal | integer | no | 0 |
| reward_xp | integer | no | 0 |
| multiplier | integer | no | 2 |
| starts_at | timestamp with time zone | no |  |
| ends_at | timestamp with time zone | no |  |
| active | boolean | no | true |
| created_by | uuid | YES |  |
| created_at | timestamp with time zone | no | now() |

### app.settings_text

| column | type | null | default |
| --- | --- | --- | --- |
| key | text | no |  |
| value | text | no |  |
| updated_by | uuid | YES |  |
| updated_at | timestamp with time zone | no | now() |
