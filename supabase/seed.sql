-- Load the original catalog, inserting authors and categories before their books.
begin;

insert into public.authors(name) values
  ('Jane Austen'),
  ('Mary Shelley'),
  ('F. Scott Fitzgerald'),
  ('Louisa May Alcott'),
  ('H. G. Wells'),
  ('Frances Hodgson Burnett'),
  ('Arthur Conan Doyle'),
  ('Herman Melville'),
  ('Charlotte Brontë'),
  ('Bram Stoker'),
  ('Emily Brontë'),
  ('Lewis Carroll'),
  ('Robert Louis Stevenson'),
  ('Oscar Wilde'),
  ('Charles Dickens'),
  ('L. M. Montgomery'),
  ('Alexandre Dumas'),
  ('Homer'),
  ('J. R. R. Tolkien'),
  ('Ursula K. Le Guin'),
  ('Chinua Achebe'),
  ('Amy Tan'),
  ('Antoine de Saint-Exupéry'),
  ('José Rizal')
on conflict (name) do nothing;

insert into public.categories(name) values
  ('Classic'),
  ('Gothic'),
  ('Fiction'),
  ('Science Fiction'),
  ('Mystery'),
  ('Adventure'),
  ('Fantasy'),
  ('Historical Fiction'),
  ('Epic')
on conflict (name) do nothing;

insert into public.books(title,author_id,category_id,published_year,copies,description,color)
select v.title,a.id,c.id,v.year,v.copies,v.description,v.color
from (values
  ('Pride and Prejudice', 'Jane Austen', 'Classic', 1813, 4, 'First impressions, family expectations, and a fiercely independent heroine.', '#984939'),
  ('Frankenstein', 'Mary Shelley', 'Gothic', 1818, 3, 'An ambitious scientist confronts the consequences of creating life.', '#38584d'),
  ('The Great Gatsby', 'F. Scott Fitzgerald', 'Classic', 1925, 5, 'A glittering portrait of ambition and longing on Long Island.', '#304b72'),
  ('Little Women', 'Louisa May Alcott', 'Fiction', 1868, 4, 'Four sisters find their own ways into adulthood.', '#a8783f'),
  ('The Time Machine', 'H. G. Wells', 'Science Fiction', 1895, 2, 'A Victorian inventor travels into the distant future.', '#55647d'),
  ('The Secret Garden', 'Frances Hodgson Burnett', 'Fiction', 1911, 4, 'A hidden garden changes the lives of three children.', '#577453'),
  ('The Adventures of Sherlock Holmes', 'Arthur Conan Doyle', 'Mystery', 1892, 3, 'Twelve cases unfold through the eyes of Dr. Watson.', '#764f45'),
  ('Moby-Dick', 'Herman Melville', 'Adventure', 1851, 2, 'A whaling voyage becomes Captain Ahab’s all-consuming pursuit.', '#366d76'),
  ('Jane Eyre', 'Charlotte Brontë', 'Gothic', 1847, 4, 'A young governess seeks independence and a life of her own.', '#714869'),
  ('Dracula', 'Bram Stoker', 'Gothic', 1897, 4, 'A group of friends tries to stop a vampire who has traveled from Transylvania to England.', '#6b3040'),
  ('Emma', 'Jane Austen', 'Classic', 1815, 4, 'A confident young matchmaker misreads the people closest to her.', '#887048'),
  ('Persuasion', 'Jane Austen', 'Classic', 1817, 3, 'Anne Elliot meets the naval officer she was persuaded to refuse years earlier.', '#647052'),
  ('Wuthering Heights', 'Emily Brontë', 'Gothic', 1847, 3, 'Obsession and revenge divide two families on the Yorkshire moors.', '#414751'),
  ('Alice’s Adventures in Wonderland', 'Lewis Carroll', 'Fantasy', 1865, 5, 'Alice follows a white rabbit into a world governed by curious rules.', '#7e5684'),
  ('Treasure Island', 'Robert Louis Stevenson', 'Adventure', 1883, 4, 'A map leads Jim Hawkins to buried treasure and a crew of pirates.', '#796244'),
  ('The Picture of Dorian Gray', 'Oscar Wilde', 'Gothic', 1890, 3, 'A portrait bears the marks of a young man’s choices while he remains unchanged.', '#504e76'),
  ('A Tale of Two Cities', 'Charles Dickens', 'Historical Fiction', 1859, 4, 'Two men’s lives converge as the French Revolution transforms Paris.', '#935f46'),
  ('Great Expectations', 'Charles Dickens', 'Classic', 1861, 3, 'An unexpected fortune changes a young orphan’s prospects and ambitions.', '#5d696a'),
  ('The War of the Worlds', 'H. G. Wells', 'Science Fiction', 1898, 3, 'A Martian invasion forces a narrator to flee through southern England.', '#63504a'),
  ('The Hound of the Baskervilles', 'Arthur Conan Doyle', 'Mystery', 1902, 4, 'Sherlock Holmes investigates a family curse on the Devon moors.', '#3a6052'),
  ('Anne of Green Gables', 'L. M. Montgomery', 'Fiction', 1908, 5, 'An imaginative orphan finds a home on Prince Edward Island.', '#647c4c'),
  ('The Count of Monte Cristo', 'Alexandre Dumas', 'Adventure', 1844, 4, 'A wrongfully imprisoned sailor escapes and plans his revenge.', '#4c606d'),
  ('The Odyssey', 'Homer', 'Epic', null, 3, 'Odysseus struggles to return home after the Trojan War.', '#965e35'),
  ('The Hobbit', 'J. R. R. Tolkien', 'Fantasy', 1937, 5, 'Bilbo Baggins joins a company of dwarves on a journey to reclaim their home.', '#49664a'),
  ('The Left Hand of Darkness', 'Ursula K. Le Guin', 'Science Fiction', 1969, 3, 'An envoy tries to build an alliance on a winterbound world.', '#425d7b'),
  ('Things Fall Apart', 'Chinua Achebe', 'Historical Fiction', 1958, 4, 'An Igbo leader confronts upheaval in his community during colonial expansion.', '#986b3f'),
  ('The Joy Luck Club', 'Amy Tan', 'Fiction', 1989, 3, 'Four Chinese American families reckon with the stories that connect mothers and daughters.', '#91423f'),
  ('The Little Prince', 'Antoine de Saint-Exupéry', 'Fantasy', 1943, 5, 'A pilot stranded in the desert meets a child who has traveled from a tiny planet.', '#4f7390'),
  ('Noli Me Tángere', 'José Rizal', 'Historical Fiction', 1887, 4, 'A young man returns to the colonial Philippines and finds his plans for reform challenged.', '#6f503e'),
  ('El Filibusterismo', 'José Rizal', 'Historical Fiction', 1891, 3, 'A wealthy jeweler returns to the Philippines with a secret plan for revenge.', '#574546')
) as v(title,author,category,year,copies,description,color)
join public.authors a on a.name=v.author
join public.categories c on c.name=v.category
on conflict (title) do nothing;

commit;
