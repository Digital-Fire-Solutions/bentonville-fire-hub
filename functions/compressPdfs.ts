import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

const ILOVEPDF_PUBLIC_KEY = Deno.env.get('ILOVEPDF_PUBLIC_KEY');
const ILOVEPDF_SECRET_KEY = Deno.env.get('ILOVEPDF_SECRET_KEY');

async function getAuthToken() {
    const response = await fetch('https://api.ilovepdf.com/v1/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ public_key: ILOVEPDF_PUBLIC_KEY })
    });
    const data = await response.json();
    return data.token;
}

async function compressPdf(fileUrl, fileName, token) {
    // Start task
    const startResponse = await fetch('https://api.ilovepdf.com/v1/start/compress', {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
    });
    const startData = await startResponse.json();
    const { server, task } = startData;

    // Download the original file
    const fileResponse = await fetch(fileUrl);
    const fileBlob = await fileResponse.blob();

    // Upload file to iLovePDF
    const formData = new FormData();
    formData.append('task', task);
    formData.append('file', fileBlob, fileName);

    const uploadResponse = await fetch(`https://${server}/v1/upload`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
    });
    const uploadData = await uploadResponse.json();
    const serverFilename = uploadData.server_filename;

    // Process compression with recommended quality (good balance)
    const processResponse = await fetch(`https://${server}/v1/process`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            task,
            tool: 'compress',
            compression_level: 'recommended',
            files: [{ server_filename: serverFilename, filename: fileName }]
        })
    });
    await processResponse.json();

    // Download compressed file
    const downloadResponse = await fetch(`https://${server}/v1/download/${task}`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
    });
    const compressedBlob = await downloadResponse.blob();

    return compressedBlob;
}

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();

        if (!user || user.role !== 'admin') {
            return Response.json({ error: 'Unauthorized - Admin only' }, { status: 401 });
        }

        const body = await req.json().catch(() => ({}));
        const protocolType = body.type || 'Fire';

        // Get auth token
        const token = await getAuthToken();

        // Get all protocols of the specified type
        const protocols = await base44.entities.Protocol.filter({ type: protocolType });
        
        const results = [];
        
        for (const protocol of protocols) {
            if (!protocol.file_url) {
                results.push({ id: protocol.id, title: protocol.title, status: 'skipped', reason: 'No file URL' });
                continue;
            }

            try {
                const fileName = protocol.file_name || `${protocol.title}.pdf`;
                
                // Get original size
                const originalResponse = await fetch(protocol.file_url);
                const originalBlob = await originalResponse.blob();
                const originalSize = originalBlob.size;

                // Compress the PDF
                const compressedBlob = await compressPdf(protocol.file_url, fileName, token);
                const compressedSize = compressedBlob.size;

                // Only update if compression actually reduced size
                if (compressedSize < originalSize) {
                    const file = new File([compressedBlob], fileName, { type: 'application/pdf' });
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

        const totalOriginal = results.filter(r => r.originalSize).reduce((sum, r) => sum + parseInt(r.originalSize), 0);
        const totalNew = results.filter(r => r.newSize).reduce((sum, r) => sum + parseInt(r.newSize), 0);

        return Response.json({
            message: `Processed ${protocols.length} ${protocolType} protocols`,
            totalSavings: totalOriginal > 0 ? Math.round((1 - totalNew / totalOriginal) * 100) + '%' : 'N/A',
            results
        });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});