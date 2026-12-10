import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import { KzBtnKind } from '../../../models/kz_btn_kind.enum';
import { KzExcursion } from '../../../models/kz_excursion.interface';
import { KzFieldType } from '../../../models/kz_field_type.enum';
import { KzFlight } from '../../../models/kz_flight.interface';
import { KzFormColumns } from '../../../models/kz_form_columns.enum';
import { DEFAULT_KZ_FORM_FIELD, KzFormField } from '../../../models/kz_form_field.interface';
import { KzFormFieldChange } from '../../../models/kz_form_field_change.interface';
import { KzFormSection } from '../../../models/kz_form_section.interface';
import { KzGuardedForm } from '../../../models/kz_guarded_form.interface';
import { KZ_LABELS } from '../../../models/kz_labels.interface';
import { KzOption } from '../../../models/kz_option.interface';
import { KzPackage } from '../../../models/kz_package.interface';
import { DEFAULT_KZ_PACKAGE_COMPOSITION, KzPackageComposition } from '../../../models/kz_package_composition.interface';
import {
    DEFAULT_KZ_PACKAGE_FORM,
    DEFAULT_KZ_PACKAGE_FORM_ERRORS,
    KzPackageForm,
    KzPackageFormErrors,
} from '../../../models/kz_package_form.interface';
import { parseList, parseResponse } from '../../../models/kz_response';
import { AuthService } from '../../../services/auth.service';
import { GlobalService } from '../../../services/global.service';
import { ItemDetailService } from '../../../services/item-detail.service';
import { KzBtn } from '../../../components/kz-btn/kz-btn';
import { KzErrorPopup } from '../../../components/kz-error-popup/kz-error-popup';
import { KzField } from '../../../components/kz-field/kz-field';
import { KzFormPanel } from '../../../components/kz-form-panel/kz-form-panel';
import { KzLoading } from '../../../components/kz-loading/kz-loading';


@Component({
    selector: 'kz-package-form-page',
    standalone: true,
    imports: [KzBtn, KzErrorPopup, KzField, KzFormPanel, KzLoading],
    templateUrl: './package-form-page.html',
    styleUrl: './package-form-page.css',
})
export class PackageFormPage implements KzGuardedForm, OnInit {
    readonly PAGE_SUBTITLE = 'Create or edit a package from the catalog.';
    readonly CREATE_TITLE = 'New package';
    readonly EDIT_TITLE = 'Edit the package';
    readonly VALIDATION_LABEL = 'Fix the fields in error before saving.';
    readonly LOADING_LABEL = KZ_LABELS.loading;
    readonly ACTIVE_LABEL = 'Active';
    readonly INACTIVE_LABEL = 'Inactive';
    readonly IDENTITY_SECTION = 'identity';
    readonly DATES_SECTION = 'dates';
    readonly TARIFF_SECTION = 'tariff';
    readonly MEDIA_SECTION = 'media';
    readonly DESCRIPTION_SECTION = 'description';
    readonly IDENTITY_TITLE = 'Package';
    readonly DATES_TITLE = 'Dates';
    readonly TARIFF_TITLE = 'Price';
    readonly MEDIA_TITLE = 'Cover';
    readonly NAME_LABEL = 'Name';
    readonly DESTINATION_LABEL = 'Destination';
    readonly START_DATE_LABEL = 'Start date';
    readonly END_DATE_LABEL = 'End date';
    readonly DURATION_LABEL = 'Nights';
    readonly PRICE_LABEL = 'Price';
    readonly DISCOUNT_LABEL = 'Discount';
    readonly IMAGE_LABEL = 'Image';
    readonly DESCRIPTION_LABEL = 'Description';
    readonly DESCRIPTION_ROWS = 4;
    readonly NAME_ERROR = 'The name is required.';
    readonly DESTINATION_ERROR = 'The destination is required.';
    readonly DURATION_ERROR = 'Enter at least one night.';
    readonly PRICE_ERROR = 'The price must be greater than zero.';
    readonly DISCOUNT_ERROR = 'The discount must be between 0 and 100.';
    readonly DISCOUNT_MAX = '100';
    readonly NIGHTS_MIN = '1';
    readonly DISCOUNT_MIN = '0';
    readonly PRICE_MIN = '0';
    readonly PRICE_STEP = '0.01';
    readonly DATE_LENGTH = 10;
    readonly ON_KIND = KzBtnKind.PRIMARY;
    readonly OFF_KIND = KzBtnKind.SECONDARY;
    readonly COMPOSITION_TITLE = 'Included flights & excursions';
    readonly COMPOSITION_CREATE_HINT = 'Save the package first. You will then be able to add flights and excursions to it.';
    readonly FLIGHTS_TITLE = 'Flights';
    readonly EXCURSIONS_TITLE = 'Excursions';
    readonly FLIGHT_SELECT_LABEL = 'Add a flight';
    readonly EXCURSION_SELECT_LABEL = 'Add an excursion';
    readonly FLIGHT_PLACEHOLDER = 'Choose a flight';
    readonly EXCURSION_PLACEHOLDER = 'Choose an excursion';
    readonly NO_FLIGHTS_LABEL = 'No flight in this package yet.';
    readonly NO_EXCURSIONS_LABEL = 'No excursion in this package yet.';
    readonly ADD_LABEL = 'Add';
    readonly REMOVE_LABEL = 'Remove';
    readonly SELECT_TYPE = KzFieldType.SELECT;
    readonly ADD_KIND = KzBtnKind.PRIMARY;
    readonly REMOVE_KIND = KzBtnKind.GHOST;

    private readonly globalService = inject(GlobalService);
    private readonly authService = inject(AuthService);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly detailService = inject(ItemDetailService);

    form: KzPackageForm = { ...DEFAULT_KZ_PACKAGE_FORM };
    errors: KzPackageFormErrors = { ...DEFAULT_KZ_PACKAGE_FORM_ERRORS };
    editingId = 0;
    isLoading = true;
    isSaving = false;
    isDirty = false;
    errorMessage = '';
    composition: KzPackageComposition = { ...DEFAULT_KZ_PACKAGE_COMPOSITION };
    catalogFlights: KzFlight[] = [];
    catalogExcursions: KzExcursion[] = [];
    selectedFlightId = '';
    selectedExcursionId = '';
    isComposing = false;


    get isEditing(): boolean {
        return this.editingId !== 0;
    }


    get formTitle(): string {
        return this.isEditing ? this.EDIT_TITLE : this.CREATE_TITLE;
    }


    get activeLabel(): string {
        return this.form.active ? this.ACTIVE_LABEL : this.INACTIVE_LABEL;
    }


    get activeKind(): KzBtnKind {
        return this.form.active ? this.ON_KIND : this.OFF_KIND;
    }


    get hasFormErrors(): boolean {
        return Object.values(this.errors).some((message: string) => message.length > 0);
    }


    get validationMessage(): string {
        return this.hasFormErrors ? this.VALIDATION_LABEL : '';
    }


    get flightOptions(): KzOption[] {
        const included = new Set(this.composition.flights.map((flight: KzFlight) => flight.id));
        const options = this.catalogFlights
            .filter((flight: KzFlight) => !included.has(flight.id))
            .map((flight: KzFlight) => ({ label: this.flightLabel(flight), value: String(flight.id) }));

        return [{ label: this.FLIGHT_PLACEHOLDER, value: '' }, ...options];
    }


    get excursionOptions(): KzOption[] {
        const included = new Set(this.composition.excursions.map((excursion: KzExcursion) => excursion.id));
        const options = this.catalogExcursions
            .filter((excursion: KzExcursion) => !included.has(excursion.id))
            .map((excursion: KzExcursion) => ({ label: this.excursionLabel(excursion), value: String(excursion.id) }));

        return [{ label: this.EXCURSION_PLACEHOLDER, value: '' }, ...options];
    }


    flightLabel(flight: KzFlight): string {
        const day = (flight.departureTime ?? '').slice(0, this.DATE_LENGTH);

        return `${flight.flightNumber} · ${flight.departureCity} → ${flight.arrivalCity} · ${day}`;
    }


    excursionLabel(excursion: KzExcursion): string {
        const day = (excursion.date ?? '').slice(0, this.DATE_LENGTH);

        return `${excursion.title} · ${excursion.location} · ${day}`;
    }


    get sections(): KzFormSection[] {
        return [
            {
                id: this.MEDIA_SECTION,
                title: this.MEDIA_TITLE,
                columns: KzFormColumns.ONE,
                fields: [
                    this.formField({
                        name: 'imageUrl',
                        label: this.IMAGE_LABEL,
                        type: KzFieldType.IMAGE,
                        value: this.form.imageUrl,
                    }),
                ],
            },
            {
                id: this.IDENTITY_SECTION,
                title: this.IDENTITY_TITLE,
                columns: KzFormColumns.TWO,
                fields: [
                    this.formField({
                        name: 'name',
                        label: this.NAME_LABEL,
                        value: this.form.name,
                        error: this.errors.name,
                        required: true,
                    }),
                    this.formField({
                        name: 'destination',
                        label: this.DESTINATION_LABEL,
                        value: this.form.destination,
                        error: this.errors.destination,
                        required: true,
                    }),
                ],
            },
            {
                id: this.DATES_SECTION,
                title: this.DATES_TITLE,
                columns: KzFormColumns.TWO,
                fields: [
                    this.formField({
                        name: 'startDate',
                        label: this.START_DATE_LABEL,
                        type: KzFieldType.DATE,
                        value: this.form.startDate,
                    }),
                    this.formField({
                        name: 'endDate',
                        label: this.END_DATE_LABEL,
                        type: KzFieldType.DATE,
                        value: this.form.endDate,
                    }),
                ],
            },
            {
                id: this.TARIFF_SECTION,
                title: this.TARIFF_TITLE,
                columns: KzFormColumns.THREE,
                fields: [
                    this.formField({
                        name: 'durationNights',
                        label: this.DURATION_LABEL,
                        type: KzFieldType.NUMBER,
                        value: this.form.durationNights,
                        min: this.NIGHTS_MIN,
                        error: this.errors.durationNights,
                        required: true,
                    }),
                    this.formField({
                        name: 'price',
                        label: this.PRICE_LABEL,
                        type: KzFieldType.NUMBER,
                        value: this.form.price,
                        min: this.PRICE_MIN,
                        step: this.PRICE_STEP,
                        error: this.errors.price,
                        required: true,
                    }),
                    this.formField({
                        name: 'discountPercentage',
                        label: this.DISCOUNT_LABEL,
                        type: KzFieldType.NUMBER,
                        value: this.form.discountPercentage,
                        min: this.DISCOUNT_MIN,
                        max: this.DISCOUNT_MAX,
                        error: this.errors.discountPercentage,
                    }),
                ],
            },
            {
                id: this.DESCRIPTION_SECTION,
                columns: KzFormColumns.ONE,
                fields: [
                    this.formField({
                        name: 'description',
                        label: this.DESCRIPTION_LABEL,
                        type: KzFieldType.TEXTAREA,
                        value: this.form.description,
                        rows: this.DESCRIPTION_ROWS,
                    }),
                ],
            },
        ];
    }


    ngOnInit(): void {
        this.load();
    }


    hasUnsavedChanges(): boolean {
        return this.isDirty;
    }


    onFieldChange(change: KzFormFieldChange): void {
        this.form = { ...this.form, [change.name]: change.value } as KzPackageForm;
        this.errors = { ...this.errors, [change.name]: '' };
        this.isDirty = true;
    }


    onToggleActive(): void {
        this.form.active = !this.form.active;
        this.isDirty = true;
    }


    onFlightSelected(value: string): void {
        this.selectedFlightId = value;
    }


    onExcursionSelected(value: string): void {
        this.selectedExcursionId = value;
    }


    async onAddFlight(): Promise<void> {
        const flightId = Number(this.selectedFlightId);

        if (flightId <= 0 || this.isComposing) {
            return;
        }

        const done = await this.sendComposition(
            this.globalService.routes.packageFlights(this.editingId),
            'POST',
            { flightId },
        );

        if (done) {
            this.selectedFlightId = '';
        }
    }


    async onRemoveFlight(flight: KzFlight): Promise<void> {
        if (this.isComposing) {
            return;
        }

        await this.sendComposition(this.globalService.routes.packageFlight(this.editingId, flight.id), 'DELETE');
    }


    async onAddExcursion(): Promise<void> {
        const excursionId = Number(this.selectedExcursionId);

        if (excursionId <= 0 || this.isComposing) {
            return;
        }

        const done = await this.sendComposition(
            this.globalService.routes.packageExcursions(this.editingId),
            'POST',
            { excursionId },
        );

        if (done) {
            this.selectedExcursionId = '';
        }
    }


    async onRemoveExcursion(excursion: KzExcursion): Promise<void> {
        if (this.isComposing) {
            return;
        }

        await this.sendComposition(this.globalService.routes.packageExcursion(this.editingId, excursion.id), 'DELETE');
    }


    onCancel(): void {
        this.router.navigateByUrl(this.globalService.pages.adminPackages);
    }


    async onSubmit(): Promise<void> {
        if (this.isSaving) {
            return;
        }

        this.errors = this.buildErrors();

        if (this.hasFormErrors) {
            return;
        }

        await this.save();
    }


    private async load(): Promise<void> {
        const id = Number(this.route.snapshot.paramMap.get('id') ?? '0');

        if (id !== 0) {
            const result = await this.detailService.load<KzPackage>(this.globalService.routes.package(id));

            if (result.signedOut) {
                this.router.navigateByUrl(this.globalService.pages.signIn);

                return;
            }

            if (result.item === null) {
                this.errorMessage = result.error.length > 0 ? result.error : KZ_LABELS.noResult;
            }
            else {
                this.startEdit(result.item);
                await this.loadCatalog();
            }
        }

        this.isLoading = false;
    }


    private async save(): Promise<void> {
        this.isSaving = true;
        this.errorMessage = '';

        try {
            const url = this.isEditing
                ? this.globalService.routes.package(this.editingId)
                : this.globalService.routes.packages;

            const response = await fetch(url, {
                method: 'POST',
                credentials: 'include',
                headers: this.authService.authHeaders,
                body: JSON.stringify(this.form),
            });
            const raw: unknown = await response.json();
            console.log(raw);

            const parsed = parseResponse<KzPackage>(raw, response.status);

            if (parsed.redirect.length > 0) {
                this.authService.clearSession();
                this.router.navigateByUrl(parsed.redirect);

                return;
            }

            if (parsed.error !== null) {
                this.errorMessage = parsed.error.message;

                return;
            }

            this.isDirty = false;

            const savedId = parsed.data?.id ?? 0;

            if (!this.isEditing && savedId > 0) {
                // A new package has no flights or excursions yet: open it in edit mode to compose it.
                this.router.navigateByUrl(this.globalService.pages.adminPackageFormEdit(savedId));

                return;
            }

            this.router.navigateByUrl(this.globalService.pages.adminPackages);
        }
        catch (error: unknown) {
            console.error(error);
            this.errorMessage = KZ_LABELS.unexpectedError;
        }
        finally {
            this.isSaving = false;
        }
    }


    private startEdit(item: KzPackage): void {
        this.editingId = item.id;
        this.form = {
            name: item.name,
            description: item.description,
            destination: item.destination,
            durationNights: String(item.durationNights),
            price: String(item.price),
            startDate: item.startDate.slice(0, this.DATE_LENGTH),
            endDate: item.endDate.slice(0, this.DATE_LENGTH),
            discountPercentage: String(item.discountPercentage),
            imageUrl: item.imageUrl,
            active: item.available,
        };
        this.composition = item.composition ?? { ...DEFAULT_KZ_PACKAGE_COMPOSITION };
        this.errors = { ...DEFAULT_KZ_PACKAGE_FORM_ERRORS };
        this.isDirty = false;
    }


    private async loadCatalog(): Promise<void> {
        const [flights, excursions] = await Promise.all([
            this.fetchCatalog<KzFlight>(this.globalService.routes.flights),
            this.fetchCatalog<KzExcursion>(this.globalService.routes.excursions),
        ]);

        this.catalogFlights = flights;
        this.catalogExcursions = excursions;
    }


    private async fetchCatalog<T>(url: string): Promise<T[]> {
        try {
            const response = await fetch(url, {
                method: 'GET',
                credentials: 'include',
                headers: this.authService.authHeaders,
            });
            const raw: unknown = await response.json();
            const parsed = parseResponse<unknown>(raw, response.status);

            return parsed.error === null ? parseList<T>(parsed.data) : [];
        }
        catch (error: unknown) {
            console.error(error);

            return [];
        }
    }


    /** Calls a composition endpoint; the answer is the updated package. Returns true on success. */
    private async sendComposition(url: string, method: 'POST' | 'DELETE', body?: object): Promise<boolean> {
        this.isComposing = true;
        this.errorMessage = '';

        try {
            const response = await fetch(url, {
                method,
                credentials: 'include',
                headers: this.authService.authHeaders,
                body: body === undefined ? undefined : JSON.stringify(body),
            });
            const raw: unknown = await response.json();
            const parsed = parseResponse<KzPackage>(raw, response.status);

            if (parsed.redirect.length > 0) {
                this.authService.clearSession();
                this.router.navigateByUrl(parsed.redirect);

                return false;
            }

            if (parsed.error !== null) {
                this.errorMessage = parsed.error.message;

                return false;
            }

            this.composition = parsed.data?.composition ?? { ...DEFAULT_KZ_PACKAGE_COMPOSITION };

            return true;
        }
        catch (error: unknown) {
            console.error(error);
            this.errorMessage = KZ_LABELS.unexpectedError;

            return false;
        }
        finally {
            this.isComposing = false;
        }
    }


    private formField(field: Partial<KzFormField>): KzFormField {
        return { ...DEFAULT_KZ_FORM_FIELD, disabled: this.isSaving, ...field };
    }


    private buildErrors(): KzPackageFormErrors {
        const errors: KzPackageFormErrors = { ...DEFAULT_KZ_PACKAGE_FORM_ERRORS };
        const durationNights = Number(this.form.durationNights);
        const price = Number(this.form.price);
        const discount = Number(this.form.discountPercentage);

        if (this.form.name.trim().length === 0) {
            errors.name = this.NAME_ERROR;
        }

        if (this.form.destination.trim().length === 0) {
            errors.destination = this.DESTINATION_ERROR;
        }

        if (durationNights < 1) {
            errors.durationNights = this.DURATION_ERROR;
        }

        if (price <= 0) {
            errors.price = this.PRICE_ERROR;
        }

        if (discount < 0 || discount > Number(this.DISCOUNT_MAX)) {
            errors.discountPercentage = this.DISCOUNT_ERROR;
        }

        return errors;
    }
}
