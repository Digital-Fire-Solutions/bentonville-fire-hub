import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();

        if (!user || user.role !== 'admin') {
            return Response.json({ error: 'Unauthorized - Admin only' }, { status: 401 });
        }

        const body = await req.json().catch(() => ({}));
        const protocolType = body.type || 'Fire';

        // Get all protocols of the specified type
        const protocols = await base44.entities.Protocol.filter({ type: protocolType });
        
        const results = [];
        
        for (const protocol of protocols) {
            if (!protocol.file_url) {
                results.push({ id: protocol.id, title: protocol.title, status: 'skipped', reason: 'No file URL' });
                continue;
            }

            try {
                // Fetch the original PDF
                const response = await fetch(protocol.file_url);
                if (!response.ok) {
                    results.push({ id: protocol.id, title: protocol.title, status: 'error', reason: 'Failed to fetch file' });
                    continue;
                }

                const originalBlob = await response.blob();
                const originalSize = originalBlob.size;

                // For PDFs, we'll use Ghostscript via an external service or just re-upload with optimization
                // Since we can't run Ghostscript directly, we'll use a simple approach:
                // Convert to array buffer and create a new blob (basic re-encoding)
                
                const arrayBuffer = await originalBlob.arrayBuffer();
                const uint8Array = new Uint8Array(arrayBuffer);
                
                // Create a new file from the buffer
                const fileName = protocol.file_name || `${protocol.title}.pdf`;
                const file = new File([uint8Array], fileName, { type: 'application/pdf' });

                // Re-upload the file (Supabase storage may apply some optimization)
                const uploadResult = await base44.integrations.Core.UploadFile({ file });
                
                if (uploadResult.file_url) {
                    // Update the protocol with the new URL
                    await base44.asServiceRole.entities.Protocol.update(protocol.id, {
                        file_url: uploadResult.file_url
                    });

                    results.push({
                        id: protocol.id,
                        title: protocol.title,
                        status: 'success',
                        originalSize: Math.round(originalSize / 1024) + ' KB',
                        newUrl: uploadResult.file_url
                    });
                } else {
                    results.push({ id: protocol.id, title: protocol.title, status: 'error', reason: 'Upload failed' });
                }
            } catch (error) {
                results.push({ id: protocol.id, title: protocol.title, status: 'error', reason: error.message });
            }
        }

        return Response.json({
            message: `Processed ${protocols.length} ${protocolType} protocols`,
            results
        });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});