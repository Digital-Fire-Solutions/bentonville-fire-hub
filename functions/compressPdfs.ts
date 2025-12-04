import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';
import ILovePDFApi from 'npm:@ilovepdf/ilovepdf-nodejs@1.2.4';
import ILovePDFFile from 'npm:@ilovepdf/ilovepdf-nodejs@1.2.4/ILovePDFFile.js';

const ILOVEPDF_PUBLIC_KEY = Deno.env.get('ILOVEPDF_PUBLIC_KEY');
const ILOVEPDF_SECRET_KEY = Deno.env.get('ILOVEPDF_SECRET_KEY');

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
        const instance = new ILovePDFApi(ILOVEPDF_PUBLIC_KEY, ILOVEPDF_SECRET_KEY);

        for (const protocol of protocols) {
            if (!protocol.file_url) {
                results.push({ id: protocol.id, title: protocol.title, status: 'skipped', reason: 'No file URL' });
                continue;
            }

            try {
                const fileName = protocol.file_name || `${protocol.title}.pdf`;
                
                // Get original size
                const originalResponse = await fetch(protocol.file_url);
                const originalBuffer = await originalResponse.arrayBuffer();
                const originalSize = originalBuffer.byteLength;

                // Create compress task
                const task = instance.newTask('compress');
                await task.start();
                
                // Add file from URL
                await task.addFile(protocol.file_url);
                
                // Process with recommended compression (best quality/size balance)
                await task.process({ compression_level: 'recommended' });
                
                // Download compressed file
                const compressedData = await task.download();
                const compressedSize = compressedData.length;

                // Only update if compression actually reduced size
                if (compressedSize < originalSize) {
                    const file = new File([compressedData], fileName, { type: 'application/pdf' });
                    const uploadResult = await base44.integrations.Core.UploadFile({ file });

                    if (uploadResult.file_url) {
                        await base44.asServiceRole.entities.Protocol.update(protocol.id, {
                            file_url: uploadResult.file_url
                        });

                        const savings = Math.round((1 - compressedSize / originalSize) * 100);
                        results.push({
                            id: protocol.id,
                            title: protocol.title,
                            status: 'compressed',
                            originalSize: Math.round(originalSize / 1024) + ' KB',
                            newSize: Math.round(compressedSize / 1024) + ' KB',
                            savings: savings + '%'
                        });
                    }
                } else {
                    results.push({
                        id: protocol.id,
                        title: protocol.title,
                        status: 'skipped',
                        reason: 'Already optimized',
                        size: Math.round(originalSize / 1024) + ' KB'
                    });
                }
            } catch (error) {
                results.push({ id: protocol.id, title: protocol.title, status: 'error', reason: error.message });
            }
        }

        const compressed = results.filter(r => r.status === 'compressed');
        const totalOriginal = compressed.reduce((sum, r) => sum + parseInt(r.originalSize), 0);
        const totalNew = compressed.reduce((sum, r) => sum + parseInt(r.newSize), 0);

        return Response.json({
            message: `Processed ${protocols.length} ${protocolType} protocols`,
            compressed: compressed.length,
            totalSavings: totalOriginal > 0 ? Math.round((1 - totalNew / totalOriginal) * 100) + '%' : 'N/A',
            results
        });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});