import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_KZ_EXCURSION, KzExcursion } from '../../../models/kz_excursion.interface';
import { DEFAULT_KZ_FLIGHT, KzFlight } from '../../../models/kz_flight.interface';
import { DEFAULT_KZ_PACKAGE, KzPackage } from '../../../models/kz_package.interface';
import { GlobalService } from '../../../services/global.service';
import { ItemDetailService } from '../../../services/item-detail.service';
import { PackageFormPage } from './package-form-page';


const PACKAGE: KzPackage = {
    ...DEFAULT_KZ_PACKAGE,
    id: 2,
    name: 'Marrakech Escape',
    destination: 'Marrakech',
    durationNights: 4,
    price: 2000,
    startDate: '2026-12-01',
    endDate: '2026-12-05',
    discountPercentage: 25,
};

const FLIGHT_A: KzFlight = { ...DEFAULT_KZ_FLIGHT, id: 2, flightNumber: 'AT200', departureCity: 'Paris', arrivalCity: 'Marrakech' };
const FLIGHT_B: KzFlight = { ...DEFAULT_KZ_FLIGHT, id: 3, flightNumber: 'AT300', departureCity: 'Lyon', arrivalCity: 'Marrakech' };
const EXCURSION_A: KzExcursion = { ...DEFAULT_KZ_EXCURSION, id: 5, title: 'Medina tour', location: 'Marrakech' };

const COMPOSED: KzPackage = {
    ...PACKAGE,
    composition: { flights: [FLIGHT_A], excursions: [EXCURSION_A] },
};

const VALID = {
    name: 'Marrakech Escape',
    destination: 'Marrakech',
    durationNights: '4',
    price: '2000',
    discountPercentage: '10',
};

let routeId = '';
const load = vi.fn();


function response(body: unknown, status = 200): { status: number; json: () => Promise<unknown> } {
    return { status, json: async () => body };
}


describe('PackageFormPage', () => {
    beforeEach(async () => {
        routeId = '';
        load.mockReset();
        await TestBed.configureTestingModule({
            imports: [PackageFormPage],
            providers: [
                provideRouter([]),
                {
                    provide: ActivatedRoute,
                    useValue: {
                        get snapshot() {
                            return {
                                paramMap: convertToParamMap(routeId === '' ? {} : { id: routeId }),
                            };
                        },
                    },
                },
                { provide: ItemDetailService, useValue: { load, reserve: vi.fn() } },
            ],
        }).compileComponents();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });


    it('should start in create mode', () => {
        const fixture = TestBed.createComponent(PackageFormPage);
        fixture.detectChanges();

        expect(fixture.componentInstance.isEditing).toBe(false);
        expect(fixture.componentInstance.formTitle).toBe(fixture.componentInstance.CREATE_TITLE);
        expect(fixture.componentInstance.sections.length).toBe(5);
    });


    it('should validate the name, destination, nights, price and discount', async () => {
        const fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);
        const fixture = TestBed.createComponent(PackageFormPage);

        fixture.componentInstance.onFieldChange({ name: 'discountPercentage', value: '150' });
        await fixture.componentInstance.onSubmit();

        expect(fixture.componentInstance.errors.name).toBe(fixture.componentInstance.NAME_ERROR);
        expect(fixture.componentInstance.errors.destination).toBe(fixture.componentInstance.DESTINATION_ERROR);
        expect(fixture.componentInstance.errors.durationNights).toBe(fixture.componentInstance.DURATION_ERROR);
        expect(fixture.componentInstance.errors.price).toBe(fixture.componentInstance.PRICE_ERROR);
        expect(fixture.componentInstance.errors.discountPercentage).toBe(fixture.componentInstance.DISCOUNT_ERROR);
        expect(fetchMock).not.toHaveBeenCalled();
    });


    it('should clear a field error and mark the form dirty when a field changes', () => {
        const fixture = TestBed.createComponent(PackageFormPage);
        fixture.componentInstance.errors.name = 'required';

        fixture.componentInstance.onFieldChange({ name: 'name', value: 'Marrakech Escape' });

        expect(fixture.componentInstance.form.name).toBe('Marrakech Escape');
        expect(fixture.componentInstance.errors.name).toBe('');
        expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
    });


    it('should save a new package and open it in edit mode to add flights and excursions', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ data: PACKAGE })));
        const fixture = TestBed.createComponent(PackageFormPage);
        const router = TestBed.inject(Router);
        const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

        for (const [name, value] of Object.entries(VALID)) {
            fixture.componentInstance.onFieldChange({ name, value });
        }
        await fixture.componentInstance.onSubmit();

        expect(navigate).toHaveBeenCalledWith(TestBed.inject(GlobalService).pages.adminPackageFormEdit(PACKAGE.id));
        expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    });


    it('should load the package being edited', async () => {
        routeId = '2';
        load.mockResolvedValue({ item: PACKAGE, error: '', signedOut: false });
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ data: [] })));
        const fixture = TestBed.createComponent(PackageFormPage);

        fixture.detectChanges();
        await fixture.whenStable();

        expect(fixture.componentInstance.isEditing).toBe(true);
        expect(fixture.componentInstance.form.name).toBe('Marrakech Escape');
        expect(fixture.componentInstance.form.startDate).toBe('2026-12-01');
    });


    it('should list only the catalog items that are not yet in the package', async () => {
        routeId = '2';
        load.mockResolvedValue({ item: COMPOSED, error: '', signedOut: false });
        vi.stubGlobal('fetch', vi.fn().mockImplementation(async (url: string) =>
            response({ data: url.includes('/api/flights') ? [FLIGHT_A, FLIGHT_B] : [EXCURSION_A] })));
        const fixture = TestBed.createComponent(PackageFormPage);

        fixture.detectChanges();
        await fixture.whenStable();

        const flightValues = fixture.componentInstance.flightOptions.map((option) => option.value);
        const excursionValues = fixture.componentInstance.excursionOptions.map((option) => option.value);

        expect(flightValues).toEqual(['', '3']);
        expect(excursionValues).toEqual(['']);
        expect(fixture.componentInstance.composition.flights).toHaveLength(1);
    });


    it('should add the selected flight to the package', async () => {
        routeId = '2';
        load.mockResolvedValue({ item: PACKAGE, error: '', signedOut: false });
        const fetchMock = vi.fn().mockImplementation(async (url: string, init?: { method?: string }) =>
            init?.method === 'POST'
                ? response({ data: { ...PACKAGE, composition: { flights: [FLIGHT_B], excursions: [] } } })
                : response({ data: [] }));
        vi.stubGlobal('fetch', fetchMock);
        const fixture = TestBed.createComponent(PackageFormPage);

        fixture.detectChanges();
        await fixture.whenStable();
        fixture.componentInstance.onFlightSelected('3');
        await fixture.componentInstance.onAddFlight();

        const global = TestBed.inject(GlobalService);
        const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');

        expect(call?.[0]).toBe(global.routes.packageFlights(2));
        expect(JSON.parse(String(call?.[1]?.body))).toEqual({ flightId: 3 });
        expect(fixture.componentInstance.composition.flights.map((flight) => flight.id)).toEqual([3]);
        expect(fixture.componentInstance.selectedFlightId).toBe('');
    });


    it('should remove an excursion from the package', async () => {
        routeId = '2';
        load.mockResolvedValue({ item: COMPOSED, error: '', signedOut: false });
        const fetchMock = vi.fn().mockImplementation(async (url: string, init?: { method?: string }) =>
            init?.method === 'DELETE'
                ? response({ data: { ...COMPOSED, composition: { flights: [FLIGHT_A], excursions: [] } } })
                : response({ data: [] }));
        vi.stubGlobal('fetch', fetchMock);
        const fixture = TestBed.createComponent(PackageFormPage);

        fixture.detectChanges();
        await fixture.whenStable();
        await fixture.componentInstance.onRemoveExcursion(EXCURSION_A);

        const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'DELETE');

        expect(call?.[0]).toBe(TestBed.inject(GlobalService).routes.packageExcursion(2, 5));
        expect(fixture.componentInstance.composition.excursions).toHaveLength(0);
    });


    it('should show the API error when a flight cannot be added', async () => {
        routeId = '2';
        load.mockResolvedValue({ item: PACKAGE, error: '', signedOut: false });
        vi.stubGlobal('fetch', vi.fn().mockImplementation(async (url: string, init?: { method?: string }) =>
            init?.method === 'POST'
                ? response({ error: { code: 'ITEM_NOT_FOUND', message: 'Flight not found.' } }, 404)
                : response({ data: [] })));
        const fixture = TestBed.createComponent(PackageFormPage);

        fixture.detectChanges();
        await fixture.whenStable();
        fixture.componentInstance.onFlightSelected('99');
        await fixture.componentInstance.onAddFlight();

        expect(fixture.componentInstance.errorMessage).toBe('Flight not found.');
        expect(fixture.componentInstance.selectedFlightId).toBe('99');
    });


    it('should navigate back to the list on cancel', () => {
        const fixture = TestBed.createComponent(PackageFormPage);
        const router = TestBed.inject(Router);
        const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

        fixture.componentInstance.onCancel();

        expect(navigate).toHaveBeenCalledWith(TestBed.inject(GlobalService).pages.adminPackages);
    });
});
