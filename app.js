// ==========================================
// ESTADO DE LA APLICACIÓN
// ==========================================
let books = [];
let isLoading = true;
let lastAction = null;
let undoTimeout = null;
let retryData = null;

// ==========================================
// REFERENCIAS DOM
// ==========================================
const loadingState = document.getElementById('loadingState');
const emptyState = document.getElementById('emptyState');
const booksGrid = document.getElementById('booksGrid');
const bookForm = document.getElementById('bookForm');
const bookCount = document.getElementById('bookCount');

// Inputs del formulario
const titleInput = document.getElementById('titleInput');
const authorInput = document.getElementById('authorInput');
const isbnInput = document.getElementById('isbnInput');
const yearInput = document.getElementById('yearInput');
const categoryInput = document.getElementById('categoryInput');

// Mensajes y notificaciones
const errorMessage = document.getElementById('errorMessage');
const errorText = document.getElementById('errorText');
const retryButton = document.getElementById('retryButton');
const undoNotification = document.getElementById('undoNotification');
const undoMessage = document.getElementById('undoMessage');
const undoButton = document.getElementById('undoButton');

// ==========================================
// FUNCIONES DE SIMULACIÓN
// ==========================================

/**
 * Simula la carga inicial de libros desde el servidor
 * Duración: 2.5 segundos para demostrar skeleton loaders
 */
function loadBooks() {
  setTimeout(() => {
    isLoading = false;
    renderBooks();
  }, 2500);
}

/**
 * Simula una operación asíncrona con el servidor
 * 50% de probabilidad de error para demostrar manejo de errores
 */
function simulateAsyncOperation() {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (Math.random() < 0.5) {
        reject(new Error('No se pudo conectar con el servidor de la biblioteca. Verifica tu conexión e intenta nuevamente.'));
      } else {
        resolve();
      }
    }, 2000);
  });
}

// ==========================================
// FUNCIONES DE GESTIÓN DE LIBROS
// ==========================================

/**
 * Agregar libro con patrón Optimistic UI
 */
async function addBook(bookData) {
  hideError();
  
  // OPTIMISTIC UI: Agregar inmediatamente a la UI
  const optimisticBook = {
    id: Date.now(),
    ...bookData,
    available: true,
    isPending: true // Marca para indicar que está pendiente
  };
  
  books.push(optimisticBook);
  renderBooks();
  clearForm();

  // Guardar datos para retry
  retryData = { bookData, bookId: optimisticBook.id };

  try {
    // Intentar guardar en el "servidor"
    await simulateAsyncOperation();
    
    // Éxito: confirmar el cambio
    const bookIndex = books.findIndex(b => b.id === optimisticBook.id);
    if (bookIndex !== -1) {
      books[bookIndex].isPending = false;
      renderBooks();
    }
    
    retryData = null;
  } catch (error) {
    // Error: revertir el cambio
    books = books.filter(b => b.id !== optimisticBook.id);
    renderBooks();
    showError(error.message);
    
    // Mantener datos del usuario en el formulario
    titleInput.value = bookData.title;
    authorInput.value = bookData.author;
    isbnInput.value = bookData.isbn;
    yearInput.value = bookData.year;
    categoryInput.value = bookData.category;
  }
}

/**
 * Toggle disponibilidad del libro con Optimistic UI
 */
function toggleAvailability(bookId) {
  const bookIndex = books.findIndex(b => b.id === bookId);
  if (bookIndex === -1) return;

  const book = books[bookIndex];
  const previousState = book.available;
  
  // OPTIMISTIC UI: Cambiar inmediatamente
  book.available = !book.available;
  renderBooks();

  // Guardar acción para deshacer
  lastAction = {
    type: 'toggle',
    bookId,
    previousState
  };

  // Mostrar notificación de deshacer
  showUndoNotification(
    book.available 
      ? `"${book.title}" marcado como disponible` 
      : `"${book.title}" marcado como prestado`
  );

  // Simular guardado en servidor
  simulateAsyncOperation().catch(() => {
    console.log('Error al guardar, pero mantenemos el cambio localmente');
  });
}

/**
 * Eliminar libro con Optimistic UI
 */
function deleteBook(bookId) {
  const bookIndex = books.findIndex(b => b.id === bookId);
  if (bookIndex === -1) return;

  const deletedBook = books[bookIndex];
  
  // OPTIMISTIC UI: Eliminar inmediatamente
  books.splice(bookIndex, 1);
  renderBooks();

  // Guardar acción para deshacer
  lastAction = {
    type: 'delete',
    book: { ...deletedBook },
    index: bookIndex
  };

  showUndoNotification(`"${deletedBook.title}" eliminado del catálogo`);

  // Simular eliminación en servidor
  simulateAsyncOperation().catch(() => {
    console.log('Error al eliminar del servidor');
  });
}

// ==========================================
// FUNCIONES DE UI
// ==========================================

/**
 * Renderizar libros en la interfaz
 */
function renderBooks() {
  if (isLoading) {
    loadingState.classList.remove('hidden');
    emptyState.classList.add('hidden');
    booksGrid.classList.add('hidden');
    bookCount.textContent = '';
    return;
  }

  loadingState.classList.add('hidden');

  if (books.length === 0) {
    emptyState.classList.remove('hidden');
    booksGrid.classList.add('hidden');
    bookCount.textContent = '';
    return;
  }

  emptyState.classList.add('hidden');
  booksGrid.classList.remove('hidden');
  bookCount.textContent = `${books.length} libro${books.length !== 1 ? 's' : ''} en el catálogo`;

  booksGrid.innerHTML = books.map(book => `
    <div class="book-card fade-in border border-gray-200 rounded-lg p-4 ${book.isPending ? 'opacity-60' : ''}">
      <!-- Book Cover Placeholder -->
      <div class="bg-gradient-to-br from-blue-500 to-purple-600 h-32 rounded mb-3 flex items-center justify-center">
        <svg class="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
        </svg>
      </div>
      
      <!-- Book Info -->
      <h3 class="font-semibold text-gray-800 mb-1 line-clamp-2" title="${book.title}">${book.title}</h3>
      <p class="text-sm text-gray-600 mb-2">por ${book.author}</p>
      
      <!-- Book Details -->
      <div class="flex flex-wrap gap-2 mb-3">
        <span class="text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded">${book.category}</span>
        <span class="text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded">${book.year}</span>
      </div>
      
      <div class="text-xs text-gray-500 mb-3">ISBN: ${book.isbn}</div>
      
      ${book.isPending ? '<p class="text-xs text-blue-600 mb-3 pulse">⏳ Guardando...</p>' : ''}
      
      <!-- Actions -->
      <div class="flex gap-2 items-center">
        <button 
          onclick="toggleAvailability(${book.id})"
          class="flex-1 px-3 py-2 text-sm rounded transition-colors ${
            book.available 
              ? 'bg-green-100 text-green-700 hover:bg-green-200' 
              : 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'
          }"
        >
          ${book.available ? '✓ Disponible' : '📖 Prestado'}
        </button>
        
        <button 
          onclick="deleteBook(${book.id})"
          class="p-2 text-red-600 hover:bg-red-50 rounded transition-colors"
          title="Eliminar libro"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
          </svg>
        </button>
      </div>
    </div>
  `).join('');
}

/**
 * Limpiar formulario
 */
function clearForm() {
  titleInput.value = '';
  authorInput.value = '';
  isbnInput.value = '';
  yearInput.value = '';
  categoryInput.value = 'Ficción';
}

/**
 * Mostrar notificación de deshacer (5 segundos)
 */
function showUndoNotification(message) {
  undoMessage.textContent = message;
  undoNotification.classList.remove('hidden');

  if (undoTimeout) clearTimeout(undoTimeout);
  undoTimeout = setTimeout(() => {
    hideUndoNotification();
  }, 5000);
}

/**
 * Ocultar notificación de deshacer
 */
function hideUndoNotification() {
  undoNotification.classList.add('hidden');
  if (undoTimeout) clearTimeout(undoTimeout);
  lastAction = null;
}

/**
 * Deshacer última acción
 */
function undoLastAction() {
  if (!lastAction) return;

  hideUndoNotification();

  if (lastAction.type === 'toggle') {
    const book = books.find(b => b.id === lastAction.bookId);
    if (book) {
      book.available = lastAction.previousState;
      renderBooks();
    }
  } else if (lastAction.type === 'delete') {
    books.splice(lastAction.index, 0, lastAction.book);
    renderBooks();
  }

  lastAction = null;
}

/**
 * Mostrar mensaje de error
 */
function showError(message) {
  errorText.textContent = message;
  errorMessage.classList.remove('hidden');
}

/**
 * Ocultar mensaje de error
 */
function hideError() {
  errorMessage.classList.add('hidden');
}

/**
 * Reintentar última operación fallida
 */
function retryLastOperation() {
  if (retryData) {
    addBook(retryData.bookData);
  }
}

// ==========================================
// EVENT LISTENERS
// ==========================================

bookForm.addEventListener('submit', (e) => {
  e.preventDefault();
  
  const bookData = {
    title: titleInput.value.trim(),
    author: authorInput.value.trim(),
    isbn: isbnInput.value.trim(),
    year: parseInt(yearInput.value),
    category: categoryInput.value
  };
  
  if (bookData.title && bookData.author) {
    addBook(bookData);
  }
});

retryButton.addEventListener('click', retryLastOperation);
undoButton.addEventListener('click', undoLastAction);

// ==========================================
// INICIALIZACIÓN
// ==========================================
loadBooks();
