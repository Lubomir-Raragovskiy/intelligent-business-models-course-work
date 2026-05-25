import React, { createContext, useEffect, useState } from 'react';
import { collection, getDocs, onSnapshot, query } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { resolveBookCoverUrls } from '../services/coverUrl';

export const BookContext = createContext();

function getCreatedAtMs(book) {
  const t = book.createdAt;
  if (!t) return 0;
  if (typeof t.toMillis === 'function') return t.toMillis();
  if (typeof t.seconds === 'number') return t.seconds * 1000;
  if (t instanceof Date) return t.getTime();
  return 0;
}

function sortBooks(books) {
  return [...books].sort((a, b) => getCreatedAtMs(b) - getCreatedAtMs(a));
}

function mapSnapshot(snapshot) {
  return snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...docSnap.data(),
  }));
}

export const BookProvider = ({ children }) => {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const booksCollection = collection(db, 'books');
    const booksQuery = query(booksCollection);

    const applyBooks = async (loaded) => {
      const sorted = sortBooks(loaded);
      setLoading(false);
      setError(null);
      setBooks(sorted);
      try {
        const withCovers = await resolveBookCoverUrls(sorted);
        setBooks(sortBooks(withCovers));
      } catch {
        /* залишаємо оригінальні URL */
      }
    };

    const unsubscribe = onSnapshot(
      booksQuery,
      (snapshot) => applyBooks(mapSnapshot(snapshot)),
      async (err) => {
        console.error('Помилка onSnapshot для книг:', err);
        try {
          const snapshot = await getDocs(booksQuery);
          applyBooks(mapSnapshot(snapshot));
        } catch (fallbackErr) {
          console.error('Помилка getDocs для книг:', fallbackErr);
          setError(fallbackErr.message || err.message);
          setLoading(false);
        }
      }
    );

    return unsubscribe;
  }, []);

  return (
    <BookContext.Provider value={{ books, loading, error }}>
      {children}
    </BookContext.Provider>
  );
};
