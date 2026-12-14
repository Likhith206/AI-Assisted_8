import { Toaster } from 'sonner';
import { NotesPage } from './pages/NotesPage';

export default function App() {
  return (
    <>
      <NotesPage />
      <Toaster
        position="bottom-center"
        richColors
        closeButton
        duration={3000}
        toastOptions={{ className: 'font-sans' }}
      />
    </>
  );
}
