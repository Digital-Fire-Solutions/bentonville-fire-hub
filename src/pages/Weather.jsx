import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { ArrowLeft, Cloud, Home } from 'lucide-react';
import WeatherWidget from '../components/weather/WeatherWidget';

export default function Weather() {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setIsAdmin(user?.role === 'admin');
    };
    fetchUser();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="bg-slate-950/50 backdrop-blur-sm border-b border-slate-700/50">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <Link to={createPageUrl('Home')}>
                <button className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
                  <Home className="w-6 h-6 text-slate-400 hover:text-white" />
                </button>
              </Link>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-sky-600 rounded-lg flex items-center justify-center">
                <Cloud className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Weather</h1>
                <p className="text-slate-400 text-sm">Bentonville, Arkansas</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-8">
        <WeatherWidget isAdmin={isAdmin} />
      </div>
    </div>
  );
}