import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { getManagedUsers } from '../services/dataService';
import { BrandLogo } from './BrandLogo';

interface ManageLoginsScreenProps {
  onBack: () => void;
}

export const ManageLoginsScreen: React.FC<ManageLoginsScreenProps> = ({
  onBack,
}) => {
  const users = getManagedUsers();

  return (
    <div className="fixed inset-0 z-[1050] bg-[#FAF6EC] flex flex-col">
      <header className="bg-[#13361C] text-[#FBF6E9] h-14 px-4 flex items-center justify-between shrink-0 border-b-2 border-[#B68B38]/60">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to admin dashboard"
          className="p-2 -ml-2 rounded-full hover:bg-white/10"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <BrandLogo size="xs" ring={false} className="ring-1 ring-[#E6D4A3]" />
          <h1 className="font-display text-lg font-semibold">Manage Logins</h1>
        </div>
        <div className="w-9" />
      </header>

      <div className="flex-1 overflow-y-auto p-4 max-w-3xl w-full mx-auto space-y-3">
        {users.map((u) => {
          const isAdmin = u.role === 'Admin';
          return (
            <div
              key={u.id}
              className="bg-white rounded-2xl border border-[#E3D7BC] p-4 flex items-center gap-4"
            >
              <div
                className={`w-11 h-11 rounded-full flex items-center justify-center text-[#FBF6E9] font-bold text-base shrink-0 ${
                  isAdmin ? 'bg-[#4F3017]' : 'bg-[#13361C]'
                }`}
              >
                {u.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-[#13361C] truncate">
                  {u.name}
                </p>
                <p className="text-xs text-[#665B4B] truncate">
                  {u.email} &middot; {u.role}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs font-semibold text-[#5E8439]">Active</p>
                <p className="text-[11px] text-[#665B4B]">{u.lastLogin}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
