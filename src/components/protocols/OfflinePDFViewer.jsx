import React, { useState, useEffect } from 'react';
import { useOfflineProtocols } from './OfflineManager';

export default function OfflinePDFViewer({ protocolId }) {
  const { getOfflineProtocol } = useOfflineProtocols();
  const [offlineData, setOfflineData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getOfflineProtocol(protocolId).then(data => {
      setOfflineData(data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [protocolId]);

  if (loading) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-800/50 rounded-xl">
        <div className="w-6 h-6 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!offlineData) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-800/50 rounded-xl">
        <p className="text-slate-400">Protocol not available offline</p>
      </div>
    );
  }

  // For PDFs stored as base64, we can display them using an object tag
  if (offlineData.contentType === 'application/pdf') {
    return (
      <object
        data={offlineData.offlineContent}
        type="application/pdf"
        className="w-full h-full"
      >
        <embed 
          src={offlineData.offlineContent} 
          type="application/pdf"
          className="w-full h-full"
        />
        <p className="text-slate-400 p-4">
          PDF viewer not supported. 
          <a 
            href={offlineData.offlineContent} 
            download={offlineData.file_name}
            className="text-blue-400 underline ml-2"
          >
            Download PDF
          </a>
        </p>
      </object>
    );
  }

  // Fallback for other content types or when embed fails
  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-slate-800/50 rounded-xl p-6">
      <p className="text-white font-medium mb-2">{offlineData.title}</p>
      <p className="text-slate-400 text-sm mb-4">Downloaded for offline viewing</p>
      <a 
        href={offlineData.offlineContent} 
        download={offlineData.file_name || 'protocol.pdf'}
        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
      >
        Open Document
      </a>
    </div>
  );
}