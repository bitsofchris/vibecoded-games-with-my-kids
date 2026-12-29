// single-threaded stand-ins for Box3D's platform layer
#include "box3d/base.h"
#include "core.h"
#include "platform.h"
#include <stddef.h>
#include <stdint.h>
uint64_t b3GetTicks( void ){ return 0; }
float b3GetMilliseconds( uint64_t t ){ (void)t; return 0; }
float b3GetMillisecondsAndReset( uint64_t* t ){ (void)t; return 0; }
void b3Yield( void ){}
void b3Sleep( int ms ){ (void)ms; }
static int s_dummy;
b3Mutex* b3CreateMutex( void ){ return (b3Mutex*)&s_dummy; }
void b3DestroyMutex( b3Mutex* m ){ (void)m; }
void b3LockMutex( b3Mutex* m ){ (void)m; }
void b3UnlockMutex( b3Mutex* m ){ (void)m; }
b3Semaphore* b3CreateSemaphore( int n ){ (void)n; return (b3Semaphore*)&s_dummy; }
void b3DestroySemaphore( b3Semaphore* s ){ (void)s; }
void b3WaitSemaphore( b3Semaphore* s ){ (void)s; }
void b3SignalSemaphore( b3Semaphore* s ){ (void)s; }
b3Thread* b3CreateThread( b3ThreadFunction* f, void* c, const char* n ){ (void)f; (void)c; (void)n; return NULL; }
void b3JoinThread( b3Thread* t ){ (void)t; }
uint32_t b3Hash( uint32_t h, const uint8_t* d, int n ){ for ( int i = 0; i < n; i++ ) h = ( h << 5 ) + h + d[i]; return h; }
