-- Add the three book series without overwriting matching titles.
begin;

insert into public.authors(name) values
  ('Suzanne Collins'),
  ('Jeff Kinney'),
  ('J. K. Rowling')
on conflict (name) do nothing;

insert into public.categories(name) values
  ('Dystopian Fiction'),
  ('Humor'),
  ('Fantasy')
on conflict (name) do nothing;

-- Join by author and category name to find the foreign keys for each book.
insert into public.books(title,author_id,category_id,published_year,copies,description,color)
select v.title,a.id,c.id,v.year,v.copies,v.description,v.color
from (values
  ('The Hunger Games', 'Suzanne Collins', 'Dystopian Fiction', 2008, 5, 'Katniss volunteers to take her sister''s place in the Hunger Games.', '#ad6b32'),
  ('Catching Fire', 'Suzanne Collins', 'Dystopian Fiction', 2009, 4, 'Katniss and Peeta return to the arena as rebellion spreads across Panem.', '#ad6b32'),
  ('Mockingjay', 'Suzanne Collins', 'Dystopian Fiction', 2010, 4, 'Katniss becomes the face of the rebellion against the Capitol.', '#ad6b32'),
  ('The Ballad of Songbirds and Snakes', 'Suzanne Collins', 'Dystopian Fiction', 2020, 3, 'A young Coriolanus Snow mentors a tribute from District 12.', '#ad6b32'),
  ('Sunrise on the Reaping', 'Suzanne Collins', 'Dystopian Fiction', 2025, 3, 'A young Haymitch Abernathy is chosen for the Fiftieth Hunger Games.', '#ad6b32'),
  ('Diary of a Wimpy Kid', 'Jeff Kinney', 'Humor', 2007, 5, 'Greg Heffley writes about his first year of middle school.', '#3974a8'),
  ('Diary of a Wimpy Kid: Rodrick Rules', 'Jeff Kinney', 'Humor', 2008, 4, 'Greg tries to keep his older brother Rodrick from sharing an embarrassing secret.', '#3974a8'),
  ('Diary of a Wimpy Kid: The Last Straw', 'Jeff Kinney', 'Humor', 2009, 4, 'Greg tries to avoid being sent to military school.', '#3974a8'),
  ('Diary of a Wimpy Kid: Dog Days', 'Jeff Kinney', 'Humor', 2009, 4, 'Greg wants to spend summer indoors, but his family has other plans.', '#3974a8'),
  ('Diary of a Wimpy Kid: The Ugly Truth', 'Jeff Kinney', 'Humor', 2010, 4, 'Greg faces the awkward parts of growing up after a falling-out with Rowley.', '#3974a8'),
  ('Diary of a Wimpy Kid: Cabin Fever', 'Jeff Kinney', 'Humor', 2011, 4, 'A snowstorm traps Greg at home with his family.', '#3974a8'),
  ('Diary of a Wimpy Kid: The Third Wheel', 'Jeff Kinney', 'Humor', 2012, 4, 'Greg scrambles to find a date for the school dance.', '#3974a8'),
  ('Diary of a Wimpy Kid: Hard Luck', 'Jeff Kinney', 'Humor', 2013, 4, 'Greg lets a Magic 8 Ball make decisions for him after his luck runs out.', '#3974a8'),
  ('Diary of a Wimpy Kid: The Long Haul', 'Jeff Kinney', 'Humor', 2014, 4, 'The Heffleys go on a family road trip that quickly falls apart.', '#3974a8'),
  ('Diary of a Wimpy Kid: Old School', 'Jeff Kinney', 'Humor', 2015, 4, 'Greg tries to get by when his town takes a break from electronics.', '#3974a8'),
  ('Diary of a Wimpy Kid: Double Down', 'Jeff Kinney', 'Humor', 2016, 4, 'Greg and Rowley try making their own scary movie.', '#3974a8'),
  ('Diary of a Wimpy Kid: The Getaway', 'Jeff Kinney', 'Humor', 2017, 4, 'A holiday trip to a tropical resort goes wrong for the Heffleys.', '#3974a8'),
  ('Diary of a Wimpy Kid: The Meltdown', 'Jeff Kinney', 'Humor', 2018, 4, 'Greg and Rowley get caught in a neighborhood snowball war.', '#3974a8'),
  ('Diary of a Wimpy Kid: Wrecking Ball', 'Jeff Kinney', 'Humor', 2019, 4, 'A home renovation causes unexpected trouble for the Heffleys.', '#3974a8'),
  ('Diary of a Wimpy Kid: The Deep End', 'Jeff Kinney', 'Humor', 2020, 4, 'A family camping trip takes a turn when heavy rain floods the campsite.', '#3974a8'),
  ('Diary of a Wimpy Kid: Big Shot', 'Jeff Kinney', 'Humor', 2021, 4, 'Greg joins a basketball team and gets a chance to take an important shot.', '#3974a8'),
  ('Diary of a Wimpy Kid: Diper Överlöde', 'Jeff Kinney', 'Humor', 2022, 4, 'Greg tags along with Rodrick''s band as it chases rock stardom.', '#3974a8'),
  ('Diary of a Wimpy Kid: No Brainer', 'Jeff Kinney', 'Humor', 2023, 4, 'Greg''s middle school is threatened with closure.', '#3974a8'),
  ('Diary of a Wimpy Kid: Hot Mess', 'Jeff Kinney', 'Humor', 2024, 4, 'A crowded summer vacation with relatives brings family secrets to light.', '#3974a8'),
  ('Diary of a Wimpy Kid: Partypooper', 'Jeff Kinney', 'Humor', 2025, 4, 'Greg hopes for a great birthday party, but his plans go sideways.', '#3974a8'),
  ('Diary of a Wimpy Kid: Fight or Flight', 'Jeff Kinney', 'Humor', 2026, 4, 'Greg puts his middle school survival skills to the test.', '#3974a8'),
  ('Harry Potter and the Philosopher''s Stone', 'J. K. Rowling', 'Fantasy', 1997, 5, 'Harry learns he is a wizard and begins his first year at Hogwarts.', '#704b8b'),
  ('Harry Potter and the Chamber of Secrets', 'J. K. Rowling', 'Fantasy', 1998, 4, 'Harry investigates a series of mysterious attacks at Hogwarts.', '#704b8b'),
  ('Harry Potter and the Prisoner of Azkaban', 'J. K. Rowling', 'Fantasy', 1999, 4, 'An escaped prisoner leads Harry to uncover secrets about his parents.', '#704b8b'),
  ('Harry Potter and the Goblet of Fire', 'J. K. Rowling', 'Fantasy', 2000, 4, 'Harry is unexpectedly chosen to compete in the Triwizard Tournament.', '#704b8b'),
  ('Harry Potter and the Order of the Phoenix', 'J. K. Rowling', 'Fantasy', 2003, 4, 'Harry and his friends form a secret group to practice defensive magic.', '#704b8b'),
  ('Harry Potter and the Half-Blood Prince', 'J. K. Rowling', 'Fantasy', 2005, 4, 'Dumbledore helps Harry uncover clues about Voldemort''s past.', '#704b8b'),
  ('Harry Potter and the Deathly Hallows', 'J. K. Rowling', 'Fantasy', 2007, 5, 'Harry, Ron, and Hermione search for the Horcruxes that keep Voldemort alive.', '#704b8b')
) as v(title,author,category,year,copies,description,color)
join public.authors a on a.name=v.author
join public.categories c on c.name=v.category
on conflict (title) do nothing;

commit;
