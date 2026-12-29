import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import { MessageSquare, Bell, X } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import FloatingChatWidget from '../components/FloatingChatWidget';
import InstallAppPrompt from '../components/InstallAppPrompt';
import { useSocket } from '../context/SocketContext';

const MainLayout = () => {
  const { toasts, dismissToast } = useSocket();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <FloatingChatWidget />
      <InstallAppPrompt />

      {/* Live Real-Time Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed top-20 right-4 z-50 flex flex-col gap-2.5 max-w-xs w-full pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto bg-white border border-emerald-200 shadow-xl rounded-2xl p-3.5 flex items-start gap-3 animate-fadeIn"
            >
              <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
                {toast.type === 'message' ? (
                  <MessageSquare className="w-4 h-4" />
                ) : (
                  <Bell className="w-4 h-4" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-extrabold text-slate-900 truncate">{toast.title}</p>
                <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">{toast.body}</p>
                {toast.link && (
                  <Link
                    to={toast.link}
                    onClick={() => dismissToast(toast.id)}
                    className="inline-block text-[11px] font-bold text-emerald-700 hover:underline mt-1"
                  >
                    Open →
                  </Link>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                aria-label="Close notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MainLayout;
