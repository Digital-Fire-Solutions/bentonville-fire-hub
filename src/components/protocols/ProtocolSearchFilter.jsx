import React, { useState, useEffect } from 'react';
import { Search, SlidersHorizontal, Star, ArrowUpDown, X, Tag } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { motion, AnimatePresence } from 'framer-motion';

export default function ProtocolSearchFilter({ 
  searchQuery, 
  setSearchQuery, 
  sortBy, 
  setSortBy, 
  selectedTags, 
  setSelectedTags,
  availableTags,
  showFavoritesOnly,
  setShowFavoritesOnly,
  favoritesCount = 0
}) {
  const [showFilters, setShowFilters] = useState(false);

  return (
    <div className="space-y-4 mb-8">
      {/* Main Search Bar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <Input
            type="text"
            placeholder="Search protocols by keyword..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-12 bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-400 h-12 text-lg"
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery('')}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setShowFilters(!showFilters)}
            className={`border-slate-700 ${showFilters ? 'bg-slate-700 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <SlidersHorizontal className="w-4 h-4 mr-2" />
            Filters
          </Button>
          
          <Button
            variant="outline"
            onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
            className={`border-slate-700 ${showFavoritesOnly ? 'bg-amber-600 border-amber-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <Star className={`w-4 h-4 mr-2 ${showFavoritesOnly ? 'fill-current' : ''}`} />
            Favorites {favoritesCount > 0 && `(${favoritesCount})`}
          </Button>
        </div>
      </div>

      {/* Expanded Filters */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-4 space-y-4">
              {/* Sort Options */}
              <div className="flex flex-col md:flex-row md:items-center gap-3">
                <div className="flex items-center gap-2 text-slate-400">
                  <ArrowUpDown className="w-4 h-4" />
                  <span className="text-sm font-medium">Sort by:</span>
                </div>
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="w-48 bg-slate-700 border-slate-600 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="name-asc">Name (A-Z)</SelectItem>
                    <SelectItem value="name-desc">Name (Z-A)</SelectItem>
                    <SelectItem value="date-desc">Date Modified (Newest)</SelectItem>
                    <SelectItem value="date-asc">Date Modified (Oldest)</SelectItem>
                    <SelectItem value="popular">Most Popular</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Tags Filter */}
              {availableTags.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-slate-400">
                    <Tag className="w-4 h-4" />
                    <span className="text-sm font-medium">Filter by tags:</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {availableTags.map((tag) => (
                      <Badge
                        key={tag}
                        variant="outline"
                        className={`cursor-pointer transition-colors ${
                          selectedTags.includes(tag)
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'border-slate-600 text-slate-300 hover:bg-slate-700'
                        }`}
                        onClick={() => {
                          if (selectedTags.includes(tag)) {
                            setSelectedTags(selectedTags.filter(t => t !== tag));
                          } else {
                            setSelectedTags([...selectedTags, tag]);
                          }
                        }}
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Clear Filters */}
              {(selectedTags.length > 0 || sortBy !== 'name-asc') && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSelectedTags([]);
                    setSortBy('name-asc');
                  }}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4 mr-1" />
                  Clear filters
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Filters Display */}
      {(selectedTags.length > 0 || showFavoritesOnly) && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-400 text-sm">Active filters:</span>
          {showFavoritesOnly && (
            <Badge className="bg-amber-600/20 text-amber-400 border-amber-600/50">
              Favorites only
              <button onClick={() => setShowFavoritesOnly(false)} className="ml-1">
                <X className="w-3 h-3" />
              </button>
            </Badge>
          )}
          {selectedTags.map((tag) => (
            <Badge key={tag} className="bg-blue-600/20 text-blue-400 border-blue-600/50">
              {tag}
              <button onClick={() => setSelectedTags(selectedTags.filter(t => t !== tag))} className="ml-1">
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}