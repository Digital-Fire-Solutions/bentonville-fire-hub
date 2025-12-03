// Service Worker for Push Notifications and Offline Support

Deno.serve(async (req) => {
  const swScript = `
const CACHE_NAME = 'bfd-cache-v4';
const STATIC_CACHE = 'bfd-static-v4';

// Essential app shell URLs to pre-cache
const APP_SHELL_URLS = [
  '/',
  '/Home'
];

self.addEventListener('install', function(event) {
  console.log('Service Worker installing...');
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      console.log('Pre-caching app shell...');
      return cache.addAll(APP_SHELL_URLS);
    }).then(function() {
      return self.skipWaiting();
    }).catch(function(err) {
      console.log('Pre-cache failed, continuing:', err);
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function(event) {
  console.log('Service Worker activated');
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.filter(function(cacheName) {
          return cacheName !== CACHE_NAME && cacheName !== STATIC_CACHE;
        }).map(function(cacheName) {
          console.log('Deleting old cache:', cacheName);
          return caches.delete(cacheName);
        })
      );
    }).then(function() {
      return clients.claim();
    })
  );
});

self.addEventListener('fetch', function(event) {
  if (event.request.method !== 'GET') return;
  
  const url = new URL(event.request.url);
  
  // Skip external resources entirely
  if (!url.href.startsWith(self.location.origin) && 
      !url.href.includes('supabase.co') &&
      !url.href.includes('googleapis.com')) {
    return;
  }
  
  // For API/function calls - network only, no caching
  if (url.pathname.startsWith('/api/') || 
      url.pathname.startsWith('/functions/')) {
    return;
  }

  // For navigation requests (page loads) - serve cached app shell
  if (event.request.mode === 'navigate') {
    event.respondWith(
      caches.match('/').then(function(cachedResponse) {
        if (cachedResponse) {
          // Update cache in background
          fetch(event.request).then(function(response) {
            if (response && response.ok) {
              caches.open(CACHE_NAME).then(function(cache) {
                cache.put('/', response);
              });
            }
          }).catch(function() {});
          return cachedResponse;
        }
        return fetch(event.request).then(function(response) {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(function(cache) {
              cache.put('/', clone);
            });
          }
          return response;
        });
      })
    );
    return;
  }

  // For static assets (JS, CSS, images) - cache first, then network
  event.respondWith(
    caches.match(event.request).then(function(cachedResponse) {
      if (cachedResponse) {
        // Return cached, update in background
        fetch(event.request).then(function(response) {
          if (response && response.ok) {
            caches.open(STATIC_CACHE).then(function(cache) {
              cache.put(event.request, response);
            });
          }
        }).catch(function() {});
        return cachedResponse;
      }

      return fetch(event.request).then(function(response) {
        if (!response || !response.ok) {
          return response;
        }

        // Cache static assets
        const contentType = response.headers.get('content-type') || '';
        const shouldCache = 
          url.pathname.endsWith('.js') ||
          url.pathname.endsWith('.css') ||
          url.pathname.endsWith('.woff2') ||
          url.pathname.endsWith('.woff') ||
          url.pathname.endsWith('.png') ||
          url.pathname.endsWith('.jpg') ||
          url.pathname.endsWith('.svg') ||
          url.pathname.endsWith('.ico') ||
          contentType.includes('javascript') ||
          contentType.includes('css') ||
          contentType.includes('font') ||
          contentType.includes('image') ||
          url.href.includes('supabase.co/storage');

        if (shouldCache) {
          const clone = response.clone();
          caches.open(STATIC_CACHE).then(function(cache) {
            cache.put(event.request, clone);
          });
        }

        return response;
      }).catch(function(error) {
        console.log('Fetch failed, returning offline fallback:', error);
        // For images, return a placeholder or nothing
        if (event.request.destination === 'image') {
          return new Response('', { status: 200 });
        }
        return new Response('Offline', { status: 503 });
      });
    })
  );
});

self.addEventListener('push', function(event) {
  console.log('Push event received:', event);
  
  let data = { title: 'Bentonville Fire Hub', body: 'New notification' };
  
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data.body = event.data.text();
    }
  }
  
  const options = {
    body: data.body || 'New notification',
    icon: data.icon || '/icon-192.png',
    badge: data.badge || '/icon-192.png',
    tag: data.tag || 'default',
    vibrate: [200, 100, 200],
    data: { 
      url: data.url || '/',
      dateOfArrival: Date.now()
    },
    actions: data.actions || []
  };
  
  event.waitUntil(
    self.registration.showNotification(data.title || 'Bentonville Fire Hub', options)
  );
});

self.addEventListener('notificationclick', function(event) {
  console.log('Notification clicked:', event);
  event.notification.close();
  
  const urlToOpen = event.notification.data?.url || '/';
  
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(urlToOpen);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});

self.addEventListener('notificationclose', function(event) {
  console.log('Notification closed:', event);
});
`;

  return Response.json({ script: swScript });
});