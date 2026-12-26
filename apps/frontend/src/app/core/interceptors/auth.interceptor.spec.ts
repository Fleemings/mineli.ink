import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { authInterceptor } from './auth.interceptor';
import { environment } from '../../../environments/environment';

describe('authInterceptor', () => {
  it('only enables credentialed requests for the application API', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting()
      ]
    });
    const client = TestBed.inject(HttpClient);
    const http = TestBed.inject(HttpTestingController);

    client.get(`${environment.apiUrl}/orders`).subscribe();
    const apiRequest = http.expectOne(`${environment.apiUrl}/orders`);
    expect(apiRequest.request.withCredentials).toBe(true);
    apiRequest.flush({});

    client.get('https://example.test/external').subscribe();
    const externalRequest = http.expectOne('https://example.test/external');
    expect(externalRequest.request.withCredentials).toBe(false);
    externalRequest.flush({});
    http.verify();
  });
});
