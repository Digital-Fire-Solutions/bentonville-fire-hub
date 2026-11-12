import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Star, ChevronRight } from 'lucide-react';

export default function ProfileFavorites({ preferences, protocols }) {
  const favoriteProtocols = preferences?.favorite_protocols || [];
  const favoriteSections = preferences?.favorite_sections || [];
  const favoriteSubcategories = preferences?.favorite_subcategories || [];

  const favoriteProtocolItems = protocols.filter((p) => favoriteProtocols.includes(p.id));

  return (
    <div className="space-y-6">
      <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
          Favorite Protocols ({favoriteProtocolItems.length})
        </h3>
        {favoriteProtocolItems.length === 0 ? (
          <p className="text-slate-400 text-sm">No favorite protocols yet. Star protocols to add them here.</p>
        ) : (
          <div className="space-y-2">
            {favoriteProtocolItems.map((protocol) => (
              <Link
                key={protocol.id}
                to={`${createPageUrl('ProtocolSection')}?type=${protocol.type}&section=${encodeURIComponent(protocol.section)}&subcategory=${encodeURIComponent(protocol.subcategory || '')}`}
              >
                <div className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg hover:bg-slate-700 transition-colors">
                  <div>
                    <p className="text-white font-medium">{protocol.title}</p>
                    <p className="text-slate-400 text-sm">
                      {protocol.type} • {protocol.section}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-500" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <Star className="w-5 h-5 text-blue-400 fill-blue-400" />
          Favorite Sections ({favoriteSections.length})
        </h3>
        {favoriteSections.length === 0 ? (
          <p className="text-slate-400 text-sm">No favorite sections yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {favoriteSections.map((sectionId) => {
              const [type, ...nameParts] = sectionId.split('-');
              const name = nameParts.join('-');
              return (
                <Link
                  key={sectionId}
                  to={`${createPageUrl('SectionSubcategories')}?type=${type}&section=${encodeURIComponent(name)}`}
                >
                  <span className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm text-white transition-colors">
                    <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                    {name}
                    <span className="text-slate-400 text-xs">({type})</span>
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <Star className="w-5 h-5 text-emerald-400 fill-emerald-400" />
          Favorite Subcategories ({favoriteSubcategories.length})
        </h3>
        {favoriteSubcategories.length === 0 ? (
          <p className="text-slate-400 text-sm">No favorite subcategories yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {favoriteSubcategories.map((subId) => {
              const parts = subId.split('-');
              const type = parts[0];
              const section = parts[1];
              const subcategory = parts.slice(2).join('-');
              return (
                <Link
                  key={subId}
                  to={`${createPageUrl('ProtocolSection')}?type=${type}&section=${encodeURIComponent(section)}&subcategory=${encodeURIComponent(subcategory)}`}
                >
                  <span className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm text-white transition-colors">
                    <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                    {subcategory}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}