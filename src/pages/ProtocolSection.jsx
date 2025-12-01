import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Upload, Search, FileText, Download, Trash2, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import UploadProtocolModal from '../components/protocols/UploadProtocolModal';
import ProtocolCard from '../components/protocols/ProtocolCard';
import PDFViewer from '../components/protocols/PDFViewer';

export default function ProtocolSection() {
  const location = useLocation();
  const urlParams = new URLSearchParams(location.search);
  const type = urlParams.get('type') || 'EMS';
  const section = urlParams.get('section') || '';
  const subcategory = urlParams.get('subcategory') || '';
  
  const [searchQuery, setSearchQuery] = useState('');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  
  const queryClient = useQueryClient();

  // Check if user is admin
  React.useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const isAdmin = currentUser?.role === 'admin';

  const { data: protocols = [], isLoading } = useQuery({
    queryKey: ['protocols', type, section, subcategory],
    queryFn: async () => {
      const allProtocols = await base44.entities.Protocol.list();
      return allProtocols.filter(p => {
        const matchesType = p.type === type;
        const matchesSection = p.section === section;
        const matchesSubcategory = subcategory ? p.subcategory === subcategory : true;
        return matchesType && matchesSection && matchesSubcategory;
      });
    }
  });

  const deleteProtocolMutation = useMutation({
    mutationFn: (id) => base44.entities.Protocol.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['protocols', type, section]);
    }
  });

  const filteredProtocols = protocols.filter(p =>
    p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const backUrl = subcategory 
    ? `${createPageUrl('SectionSubcategories')}?type=${type}&section=${encodeURIComponent(section)}`
    : (type === 'EMS' ? createPageUrl('EMSProtocols') : createPageUrl('FireSOGs'));
  const typeColor = type === 'EMS' ? 'red' : 'orange';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <div className="bg-slate-950/50 backdrop-blur-sm border-b border-slate-700/50 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link to={backUrl}>
                <button className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
                  <ArrowLeft className="w-6 h-6 text-slate-400 hover:text-white" />
                </button>
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">{subcategory || section}</h1>
                <p className="text-slate-400 text-sm">{subcategory ? `${section} • ${type}` : `${type} Protocols`}</p>
              </div>
            </div>
            {isAdmin && (
              <Button
                onClick={() => setShowUploadModal(true)}
                className={`bg-${typeColor}-600 hover:bg-${typeColor}-700`}
                style={{
                  backgroundColor: type === 'EMS' ? '#dc2626' : '#ea580c',
                  color: 'white'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = type === 'EMS' ? '#b91c1c' : '#c2410c';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = type === 'EMS' ? '#dc2626' : '#ea580c';
                }}
              >
                <Plus className="w-5 h-5 mr-2" />
                Upload Protocol
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-12">
        {/* Search Bar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="relative max-w-2xl">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <Input
              type="text"
              placeholder="Search protocols..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12 bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-400 h-12 text-lg"
            />
          </div>
        </motion.div>

        {/* Protocols List */}
        {isLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="bg-slate-800/50 rounded-xl h-48"></div>
              </div>
            ))}
          </div>
        ) : filteredProtocols.length === 1 ? (
              <PDFViewer 
                protocol={filteredProtocols[0]} 
                onDelete={() => deleteProtocolMutation.mutate(filteredProtocols[0].id)}
                isAdmin={isAdmin}
              />
            ) : filteredProtocols.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-16"
          >
            <FileText className="w-16 h-16 text-slate-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">No protocols found</h3>
            <p className="text-slate-400 mb-6">
              {searchQuery ? 'Try a different search term' : 'Upload your first protocol to get started'}
            </p>
            {!searchQuery && isAdmin && (
              <Button
                onClick={() => setShowUploadModal(true)}
                className="bg-red-600 hover:bg-red-700"
              >
                <Upload className="w-5 h-5 mr-2" />
                Upload Protocol
              </Button>
            )}
          </motion.div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence>
              {filteredProtocols.map((protocol, index) => (
                <ProtocolCard
                  key={protocol.id}
                  protocol={protocol}
                  index={index}
                  onDelete={() => deleteProtocolMutation.mutate(protocol.id)}
                  typeColor={typeColor}
                  isAdmin={isAdmin}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Upload Modal */}
      <UploadProtocolModal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        type={type}
        section={section}
        subcategory={subcategory}
        typeColor={typeColor}
      />
    </div>
  );
}