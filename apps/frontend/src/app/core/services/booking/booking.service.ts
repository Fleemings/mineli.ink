import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccessResponse, BookingSubmitResponse } from '../../api/openapi.types';
import { BookingSubmitPayload } from '../../../screens/booking/booking.model';

/**
 * Single service for the booking screen's backend interaction: forwarding a completed
 * submission as `multipart/form-data`. The uploaded reference images/placement photo
 * are sent as real file parts (not just file names) so the backend can forward them
 * as genuine email attachments. There's no "form options" fetch here: the set of
 * selectable approximate-size values is owned entirely by the frontend — see
 * `APPROXIMATE_SIZE_OPTIONS` in `booking.model.ts`.
 */
@Injectable({
  providedIn: 'root'
})
export class BookingService {
  private readonly http = inject(HttpClient);

  async submit(payload: BookingSubmitPayload): Promise<void> {
    const formData = new FormData();
    formData.append('name', payload.name);
    formData.append('email', payload.email);
    formData.append('placement', payload.placement);
    formData.append('approximateSize', payload.approximateSize);
    formData.append('likedWorkReason', payload.likedWorkReason);
    formData.append('availabilityYear', String(payload.availabilityYear));
    for (const month of payload.availabilityMonths) {
      formData.append('availabilityMonths', String(month));
    }
    for (const weekday of payload.availabilityWeekdays) {
      formData.append('availabilityWeekdays', String(weekday));
    }
    for (const dayPeriod of payload.availabilityDayPeriods) {
      formData.append('availabilityDayPeriods', dayPeriod);
    }

    for (const file of payload.referenceImages) {
      formData.append('referenceImages', file, file.name);
    }

    const [placementPhoto] = payload.placementPhoto;
    if (placementPhoto) {
      formData.append('placementPhoto', placementPhoto, placementPhoto.name);
    }

    await firstValueFrom(
      this.http.post<ApiSuccessResponse<BookingSubmitResponse>>(
        `${environment.apiUrl}/booking/submit`,
        formData
      )
    );
  }
}
