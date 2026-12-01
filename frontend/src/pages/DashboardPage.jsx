import React from 'react';
import EmailList from '../components/dashboard/EmailList';
import EmailDetail from '../components/dashboard/EmailDetail';
import { useEmails } from '../context/EmailContext';
import { Mail } from 'lucide-react';
import { glassCx } from '../components/glass';

export default function DashboardPage() {
  const { selectedEmailId } = useEmails();

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Email List Pane */}
      <div
        className={glassCx(
          'w-full md:w-[360px] lg:w-[400px] xl:w-[430px] h-full flex-shrink-0 border-r border-[var(--glass-border)]',
          selectedEmailId ? 'hidden md:flex' : 'flex'
        )}
      >
        <EmailList />
      </div>

      {/* Email Detail Pane */}
      <div
        className={glassCx(
          'flex-1 h-full min-w-0',
          selectedEmailId ? 'flex' : 'hidden md:flex'
        )}
      >
        {selectedEmailId ? (
          <EmailDetail />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center">
            <div className="glass-surface rounded-[22px] p-7 max-w-xs w-full flex flex-col items-center">
              <div className="w-12 h-12 rounded-2xl glass-ai-accent flex items-center justify-center mb-3.5 text-nexora-electric dark:text-indigo-300">
                <Mail className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-display font-semibold text-[var(--text-primary)] mb-1">
                No message selected
              </h3>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Select a conversation from the list to read its full contents, download attachments, or reply.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
