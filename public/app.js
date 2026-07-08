const quoteDisplay = document.querySelector('#quote-display');
const historyList = document.querySelector('#history-list');
const newQuoteButton = document.querySelector('#new-quote-btn');

const DB_NAME = 'quote-history-db';
const STORE_NAME = 'quotes';

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('savedAt', 'savedAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function saveQuote(quote) {
  return new Promise(async (resolve, reject) => {
    try {
      const db = await openDatabase();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const payload = {
        id: crypto.randomUUID(),
        content: quote.content,
        author: quote.author,
        tags: quote.tags || [],
        savedAt: new Date().toISOString()
      };

      const request = store.add(payload);
      request.onsuccess = () => resolve(payload);
      request.onerror = () => reject(request.error);
    } catch (error) {
      reject(error);
    }
  });
}

function getHistory() {
  return new Promise(async (resolve, reject) => {
    try {
      const db = await openDatabase();
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        const items = request.result || [];
        resolve(items.sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt)).slice(0, 8));
      };
      request.onerror = () => reject(request.error);
    } catch (error) {
      reject(error);
    }
  });
}

async function loadQuote() {
  quoteDisplay.innerHTML = '<p>Loading a fresh quote...</p>';

  try {
    const response = await fetch('https://api.quotable.io/random?maxLength=140');
    if (!response.ok) {
      throw new Error('The quote service is unavailable right now.');
    }

    const data = await response.json();
    const quote = {
      content: data.content,
      author: data.author,
      tags: data.tags || []
    };

    await saveQuote(quote);
    renderQuote(quote);
    await renderHistory();
  } catch (error) {
    quoteDisplay.innerHTML = `<p class="placeholder">${error.message}</p>`;
  }
}

function renderQuote(quote) {
  quoteDisplay.innerHTML = `
    <p class="quote-text">“${quote.content}”</p>
    <p class="quote-author">— ${quote.author}</p>
  `;
}

async function renderHistory() {
  try {
    const history = await getHistory();
    if (!history.length) {
      historyList.innerHTML = '<li class="history-item">No saved quotes yet.</li>';
      return;
    }

    historyList.innerHTML = history
      .map(
        (entry) => `
          <li class="history-item">
            <strong>“${entry.content}”</strong>
            <div class="quote-author">— ${entry.author}</div>
          </li>
        `
      )
      .join('');
  } catch (error) {
    historyList.innerHTML = `<li class="history-item">${error.message}</li>`;
  }
}

newQuoteButton.addEventListener('click', loadQuote);

renderHistory();
loadQuote();
