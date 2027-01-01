'use client';
import React, { useState, useEffect } from "react";
import { TEXT_LIMITS } from "@/lib/textLimits";
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { entities } from "@/lib/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { useTranslation } from "react-i18next";

import { ArrowLeft, Store } from "lucide-react";
import { withNoSSR } from "@/components/map/DynamicMap";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getTemplateById, type TemplateSection } from "@/lib/businessTemplates";
import { findSubcategoryForType, layoutsFor, legacyCategoryFor, mainCategoryFromLegacy } from "@/lib/businessTaxonomy";
import { layoutCard, layoutTemplateId, parseLayoutTemplateId } from "@/lib/businessLayouts";
import BusinessTypePicker, { type BusinessTypeValue } from "@/components/business/BusinessTypePicker";
import LegacyCategoryPicker from "@/components/business/LegacyCategoryPicker";
import { useFeatureFlag } from "@/lib/useFeatureFlag";
import { finalBusinessSections, type LoadedBusinessSections } from "@/lib/businessSectionsOnSave";

const LocationPinPicker = withNoSSR(() => import("@/components/map/LocationPinPicker"));

import TemplateCard from "@/components/profile/TemplateCard";
import ImageUpload from "@/components/ui/ImageUpload";
import ErrorBoundary from '@/components/ErrorBoundary';
import { toast } from 'sonner';
import PaymentAccountsManager from '@/components/business/PaymentAccountsManager';
import DeliveryOptionsManager from '@/components/business/DeliveryOptionsManager';
import AppointmentSetupManager from '@/components/appointments/AppointmentSetupManager';
import GiftManager from '@/components/gifts/GiftManager';
import DeleteBusinessSection from '@/components/business/DeleteBusinessSection';
import { VisibilityFieldset, asVisibility, type BusinessVisibility } from '@/components/business/VisibilityChoice';
import { topicById, topicsFor } from '@/lib/contentRules';
import { guideHref } from '@/lib/sellerGuide';
import { useUnsavedWarning } from '@/lib/useUnsavedWarning';
import { useHashScroll } from '@/lib/useHashScroll';
import { ContactLinksFields, LegalFields, ReturnPolicyField, type DetailsErrors } from '@/components/business/BusinessDetailsFields';
import { detailsForm, getOwnDetails, saveDetails } from '@/lib/businessDetails';
import HoursField from '@/components/showroom/HoursField';
import { parseBusinessHours, readOpeningHours, type DayHours } from '@/lib/openingHours';
import { apiErrorBody, apiErrorMessage } from '@/lib/apiErrorMessage';
import Link from 'next/link';

function BusinessCreate() {
  const { t } = useTranslation();
  // Off brings back the older category grid without a deploy (DECISIONS 2026-11-25).
  const typePickerOn = useFeatureFlag('business-type-picker', true);
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const draftId = searchParams.get('draftId');
  const paramId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const idValue = searchParams.get("id") || paramId;
  const id = typeof idValue === 'string' ? idValue : '';
  const isEdit = !!id;
  // Edit on the business profile: only profile details, never the website, payments, delivery or deletion
  // (owner, 31 Dec 2026). Saving returns to the profile, to see the result.
  const fromProfile = isEdit && searchParams.get('from') === 'profile';
  const { user, refreshHasBusiness } = useAuth();
  const [saving, setSaving] = useState(false);
  // A second tap before React re-renders the disabled button must not send a
  // second create (owners ended up with two identical businesses).
  const savingRef = React.useRef(false);
  // The name as saved, for the delete confirmation (not the unsaved edit).
  const [savedName, setSavedName] = useState("");
  // My business links straight to a section, for example #payment-accounts.
  const [loaded, setLoaded] = useState(false);
  useHashScroll(loaded);
  // Saving while a photo is still uploading would save the business without it.
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const uploading = uploadingLogo || uploadingCover;
  type BizState = {
    business_name: string;
    business_category: string;
    business_main_category: string;
    business_subcategory: string;
    business_type: string;
    business_template: string;
    business_description: string;
    business_contact_email: string;
    business_contact_phone: string;
    business_address: string;
    business_theme_color: string;
    business_logo_url: string | string[];
    business_cover_url: string | string[];
    pickup_address: string;
    public_contact_fields: string[];
    visibility: BusinessVisibility;
    latitude: number | null;
    longitude: number | null;
  };
  const [business, setBusiness] = useState<BizState>(() => ({
    business_name: "", business_category: "", business_template: "",
    business_main_category: "", business_subcategory: "", business_type: "",
    business_description: "", business_contact_email: "", business_contact_phone: "",
    business_address: "", business_theme_color: "#2563EB",
      business_logo_url: "", business_cover_url: "",
    pickup_address: "",
    // Phone and email public by default; the address only if the owner chooses (decision §2.3).
    public_contact_fields: ["business_contact_phone", "business_contact_email"],
    // Public by default: guests can open the site from a QR code or link (decision §2).
    visibility: "public",
    // Map pin: customers see only the distance unless the address is public.
    latitude: null, longitude: null,
  }));

  // The details as loaded or first shown: anything else is not saved yet (audit PB-7).
  const [savedDetails, setSavedDetails] = useState(() => JSON.stringify(business));
  // Profile edit only: hours, contact links, legal details and the return policy.
  const [details, setDetails] = useState(() => detailsForm());
  const [hours, setHours] = useState<DayHours[] | null>(null);
  const [savedExtras, setSavedExtras] = useState(() => JSON.stringify([detailsForm(), null]));
  const [errors, setErrors] = useState<DetailsErrors>({});
  const changed = JSON.stringify(business) !== savedDetails || JSON.stringify([details, hours]) !== savedExtras;
  const mayLeave = useUnsavedWarning(changed, t('businessForm.leaveConfirm'));

  // The sections saved on the business when it was loaded, and the template
  // they came from: an edit keeps them instead of resetting to template samples.
  const loadedSections = React.useRef<LoadedBusinessSections | null>(null);

  useEffect(() => {
    if (isEdit) loadBusiness();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.id]);

  const loadBusiness = async () => {
    try {
      const [b, ownDetails] = await Promise.all([entities.Business.get(id), fromProfile ? getOwnDetails(id) : undefined]);
      if (b.owner_id && user?.id && b.owner_id !== user.id && user.role !== 'admin') {
        toast.error(t('businessForm.notYours'));
        router.replace('/business');
        return;
      }
      let saved: unknown = b.business_sections;
      if (typeof saved === 'string') { try { saved = JSON.parse(saved); } catch { saved = []; } }
      loadedSections.current = {
        category: b.business_category || "",
        template: Array.isArray(b.business_template) ? String(b.business_template[0] ?? "") : (b.business_template || ""),
        sections: Array.isArray(saved) ? (saved as TemplateSection[]) : [],
      };
      setSavedName(b.business_name || "");
      setLoaded(true);
      const mainCategory = b.business_main_category || mainCategoryFromLegacy(b.business_category || "");
      const details: BizState = {
        business_name: b.business_name || "",
        business_category: b.business_category || "",
        // Businesses saved before the type picker have only the older category.
        business_main_category: mainCategory,
        business_subcategory: b.business_subcategory || findSubcategoryForType(mainCategory, b.business_type || "")?.key || "",
        business_type: b.business_type || "",
        // Older records stored the template as a list; keep its first value.
        business_template: Array.isArray(b.business_template) ? String(b.business_template[0] ?? "") : (b.business_template || ""),
        business_description: b.business_description || "",
        business_contact_email: b.business_contact_email || "",
        business_contact_phone: b.business_contact_phone || "",
        business_address: b.business_address || "",
        business_theme_color: b.business_theme_color || "#2563EB",
        business_logo_url: b.business_logo_url || "",
        business_cover_url: b.business_cover_url || "",
        pickup_address: typeof b.pickup_address === "string" ? b.pickup_address : "",
        public_contact_fields: Array.isArray(b.public_contact_fields) ? (b.public_contact_fields as string[]) : ["business_contact_phone", "business_contact_email"],
        visibility: asVisibility(b.visibility),
        latitude: b.latitude != null && b.latitude !== "" ? Number(b.latitude) : null,
        longitude: b.longitude != null && b.longitude !== "" ? Number(b.longitude) : null,
      };
      setBusiness(details);
      setSavedDetails(JSON.stringify(details));
      const extras = detailsForm(ownDetails);
      const week = parseBusinessHours(b.business_hours);
      setDetails(extras);
      setHours(week);
      setSavedExtras(JSON.stringify([extras, week]));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('businessForm.loadFailed'));
    }
  };

  /** The profile's own details; the pickup address and the website's template and sections are not sent, so they stay as they are. */
  const saveProfile = async () => {
    await saveDetails(id, details);
    const own: Partial<BizState> = { ...business };
    delete own.business_template;
    delete own.pickup_address;
    await entities.Business.update(id, {
      ...own,
      business_main_category: own.business_main_category || null,
      business_subcategory: own.business_subcategory || null,
      business_type: own.business_type || null,
      ...(JSON.stringify(hours) !== JSON.stringify(JSON.parse(savedExtras)[1]) ? { business_hours: hours && JSON.stringify(readOpeningHours(hours)) } : {}),
    });
  };

  /** Marks the boxes the server refused and moves to the first one. */
  const showFieldErrors = (e: unknown) => {
    const fields = apiErrorBody(e)?.fields;
    if (!fromProfile || !Array.isArray(fields)) return;
    setErrors(Object.fromEntries(fields.map((f) => [String(f?.field), t(`businessForm.details.error.${f?.field}`, { defaultValue: String(f?.message ?? '') })])));
    const first = document.getElementById(`business-${String(fields[0]?.field).replaceAll('_', '-')}`);
    first?.focus();
  };

  const handleSave = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setErrors({});
    const sections = JSON.stringify(finalBusinessSections({ isEdit, loaded: loadedSections.current, category: business.business_category, template: business.business_template, businessType: business.business_type }, business));
    // Picker fields not chosen yet are saved as empty (null), never as "".
    const updateData = {
      ...business,
      business_main_category: business.business_main_category || null,
      business_subcategory: business.business_subcategory || null,
      business_type: business.business_type || null,
      business_sections: sections,
      owner_id: user?.id,
    };
    let savedId = id;
    try {
      if (fromProfile) {
        await saveProfile();
      } else if (isEdit) {
        await entities.Business.update(id, updateData);
      } else {
        savedId = (await entities.Business.create(updateData))?.id ?? '';
        // Update user profile to mark has_business_profile
        const profiles = await entities.UserProfile.filter({ user_id: user?.id });
        if (profiles.length > 0) {
          await entities.UserProfile.update(profiles[0].id, { has_business_profile: true });
        }
      }
      // Always the business that was saved, never the owner's first one (audit PB-5).
      if (isEdit) {
        toast.success(t('editProfile.businessSaved'));
        // Replace, so Back on the profile does not reopen the form.
        if (fromProfile) router.replace(`/profile?view=business&business=${encodeURIComponent(savedId)}`);
        else router.push(`/business?business=${encodeURIComponent(savedId)}`);
      } else {
        router.push(draftId ? `/showroom/create?edit=${encodeURIComponent(draftId)}` : `/profile?view=business${savedId ? `&business=${encodeURIComponent(savedId)}` : ''}`);
      }
      if (!isEdit) void refreshHasBusiness(); // the menu now says My business
    } catch (e) {
      showFieldErrors(e);
      toast.error(e instanceof Error ? e.message : apiErrorMessage(e, t('businessForm.saveFailed')));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const loadedTemplate = loadedSections.current?.template ?? "";
  const layoutIds = business.business_main_category ? layoutsFor(business.business_main_category, business.business_subcategory) : [];
  // Layout names and descriptions are translated; older templates keep their own wording.
  const localize = <C extends { id: string; name: string; desc?: string }>(card: C): C => {
    const layout = parseLayoutTemplateId(card.id);
    return layout
      ? { ...card, name: t(`businessType.layout.${layout}.name`, { defaultValue: card.name }), desc: t(`businessType.layout.${layout}.desc`, { defaultValue: card.desc }) }
      : card;
  };
  const templateCards = layoutIds.map(l => localize(layoutCard(l, business.business_type)));
  // An existing business always sees the template it is on, first, so saving without a new pick changes nothing.
  if (isEdit && loadedTemplate && !templateCards.some(t => t.id === loadedTemplate)) {
    const layout = parseLayoutTemplateId(loadedTemplate);
    const current = layout
      ? layoutCard(layout, business.business_type)
      : getTemplateById(loadedSections.current?.category ?? "", loadedTemplate);
    if (current) {
      const card = localize({ ...current, id: loadedTemplate });
      templateCards.unshift({ ...card, name: t('businessType.current', { name: card.name }) });
    }
  }

  // Flag off: the older grid sets the older category; the main category follows it,
  // and a type chosen under another category is cleared.
  const pickLegacyCategory = ({ category, template }: { category: string; template: string }) => {
    setBusiness(prev => {
      const main = mainCategoryFromLegacy(category);
      const sameMain = main === prev.business_main_category;
      return {
        ...prev,
        business_category: category,
        business_template: template,
        business_main_category: main,
        business_subcategory: sameMain ? prev.business_subcategory : "",
        business_type: sameMain ? prev.business_type : "",
      };
    });
  };

  const pickBusinessType = (next: BusinessTypeValue) => {
    setBusiness(prev => {
      const categoryChanged = next.category !== prev.business_main_category;
      const layouts = layoutsFor(next.category, next.subcategory).map(layoutTemplateId);
      // An edit never swaps the template by itself: that would replace the owner's website on save.
      // A new business moves to the best-fit layout unless its current pick still fits.
      const keepTemplate = isEdit || (!categoryChanged && layouts.includes(prev.business_template));
      return {
        ...prev,
        business_main_category: next.category,
        business_subcategory: next.subcategory,
        business_type: next.type,
        business_category: categoryChanged || !isEdit ? legacyCategoryFor(next.category, next.type) : prev.business_category,
        business_template: keepTemplate ? prev.business_template : (layouts[0] ?? ""),
      };
    });
  };

  // The profile edit is longer, so its parts have headings.
  const heading = (key: string) => fromProfile && <h2 className="border-t border-border/50 pt-5 font-display text-lg font-semibold">{t(`businessForm.part.${key}`)}</h2>;
  return (
      {/* A field opened by its address (#business-tin) stays below the top bar, with its label. */}
      <div className="max-w-lg mx-auto [&_[id^=business-]]:scroll-mt-28">
        <button onClick={() => { if (mayLeave()) router.back(); }} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="w-4 h-4" /> {t('common.back')}
        </button>
        <div className="flex items-center gap-2 mb-6">
          <Store className="w-6 h-6 text-primary" />
          <h1 className="font-display text-2xl font-bold">{fromProfile ? t('businessForm.editProfileTitle') : isEdit ? t('businessForm.editTitle') : t('businessForm.newTitle')}</h1>
        </div>

        {isEdit && !fromProfile && (
          <Link href={`/business/edit?id=${encodeURIComponent(id)}&from=profile`} className="mb-4 block rounded-xl border border-border/60 px-3 py-2.5 text-sm text-primary hover:bg-secondary">{t('businessForm.toProfileEdit')}</Link>
        )}

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div data-page-guide="biz-create-logo">
              <Label>{t('businessForm.logo')}</Label>
              <div className="mt-1">
                <ImageUpload
                  value={business.business_logo_url}
                  onChange={url => setBusiness({...business, business_logo_url: url})}
                  placeholder={t('businessForm.uploadLogo')}
                  aspectRatio="aspect-square"
                  maxDimension={512}
                  onUploadingChange={setUploadingLogo}
                />
              </div>
            </div>
            <div data-page-guide="biz-create-cover">
              <Label>{t('businessForm.cover')}</Label>
              <div className="mt-1">
                <ImageUpload
                  value={business.business_cover_url}
                  onChange={url => setBusiness({...business, business_cover_url: url})}
                  placeholder={t('businessForm.uploadCover')}
                  aspectRatio="aspect-video"
                  maxDimension={1920}
                  onUploadingChange={setUploadingCover}
                />
              </div>
            </div>
          </div>
          <div data-page-guide="biz-create-name">
            <Label htmlFor="business-name">{t('businessForm.name')}</Label>
            <Input id="business-name" maxLength={TEXT_LIMITS.business_name} value={business.business_name} onChange={e => setBusiness({...business, business_name: e.target.value})} placeholder={t('businessForm.namePlaceholder')} className="mt-1 h-11" />
          </div>
          <div data-page-guide="biz-create-description">
            <Label htmlFor="business-description">{t('businessForm.description')}</Label>
            <Textarea id="business-description" value={business.business_description} onChange={e => setBusiness({...business, business_description: e.target.value})} placeholder={t('businessForm.descriptionPlaceholder')} className="mt-1" rows={2} />
          </div>
          {typePickerOn ? (
            <>
            <div id="business-type" className="scroll-mt-20" data-testid="business-type-field">
              <Label data-page-guide="biz-create-category">{t('businessType.fieldLabel')}</Label>
              <p className="mt-0.5 text-xs text-muted-foreground">{t('businessType.fieldHint')}</p>
              {isEdit && business.business_name && !business.business_type && (
                <p role="note" className="mt-2 rounded-lg border border-primary/30 bg-primary-subtle px-3 py-2 text-xs">
                  <span className="font-semibold">{t('businessType.noticeLead')}</span> {t('businessType.notice')}
                </p>
              )}
              <BusinessTypePicker
                value={{ category: business.business_main_category, subcategory: business.business_subcategory, type: business.business_type }}
                onChange={pickBusinessType}
              />
              {(() => {
                // Rules that come with this kind of business (owner decision 29 Nov 2026); confirmed before publishing.
                const rules = topicsFor({ main_category: business.business_main_category, type: business.business_type }, []).filter((id) => id !== 'responsibility');
                if (!business.business_type || !rules.length) return null;
                return (
                  <p role="note" data-testid="business-type-rules" className="mt-2 rounded-lg border border-warning/30 bg-warning-subtle px-3 py-2 text-xs text-warning-subtle-foreground">
                    <span className="font-semibold">Rules for this kind of business:</span>{' '}
                    {rules.map((id, i) => (
                      <React.Fragment key={id}>{i > 0 && ', '}<a href={guideHref(id)} target="_blank" rel="noopener" className="underline">{topicById(id)?.title}</a></React.Fragment>
                    ))}. You will be asked to confirm them before your website goes live.
                  </p>
                );
              })()}
            </div>
            {!fromProfile && business.business_main_category && (
              <div>
                <Label>{t('businessType.templateLabel')}</Label>
                <div className="space-y-2 mt-2">
                  {templateCards.map(tpl => (
                    <TemplateCard
                      key={tpl.id}
                      template={tpl}
                      selected={business.business_template === String(tpl.id)}
                      onSelect={() => setBusiness({...business, business_template: String(tpl.id)})}
                    />
                  ))}
                </div>
              </div>
            )}
            </>
          ) : (
            <LegacyCategoryPicker
              category={business.business_category}
              template={business.business_template}
              hideTemplates={fromProfile}
              onChange={pickLegacyCategory}
            />
          )}
          {heading('contact')}
          <div data-page-guide="biz-create-contact" className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="business-contact-email">{t('businessForm.contactEmail')}</Label>
              <Input id="business-contact-email" type="email" value={business.business_contact_email} onChange={e => setBusiness({...business, business_contact_email: e.target.value})} className="mt-1 h-11" />
            </div>
            <div>
              <Label htmlFor="business-contact-phone">{t('businessForm.contactPhone')}</Label>
              <Input id="business-contact-phone" type="tel" value={business.business_contact_phone} onChange={e => setBusiness({...business, business_contact_phone: e.target.value})} placeholder="+251 9 12 34 56 78" className="mt-1 h-11" />
            </div>
          </div>
          {fromProfile && <ContactLinksFields value={details} errors={errors} onChange={setDetails} />}
          {heading('place')}
          <div>
            <Label htmlFor="business-address">{t('businessForm.address')}</Label>
            <Input id="business-address" autoComplete="street-address" value={business.business_address} onChange={e => setBusiness({...business, business_address: e.target.value})} placeholder={t('businessForm.addressPlaceholder')} className="mt-1 h-11" />
          </div>
          <div id="business-map" className="scroll-mt-20">
            <Label>{t('businessForm.mapLabel')}</Label>
            <p className="mt-0.5 mb-2 text-xs text-muted-foreground">{t('businessForm.mapHint', { button: t(isEdit ? 'businessForm.update' : 'businessForm.create') })}</p>
            <LocationPinPicker
              value={business.latitude != null && business.longitude != null ? { lat: business.latitude, lng: business.longitude } : null}
              onChange={pin => setBusiness(prev => ({ ...prev, latitude: pin ? pin.lat : null, longitude: pin ? pin.lng : null }))}
            />
          </div>
          {fromProfile && (
            <>
              <div>
                <Label>{t('studio.hours.legend')}</Label>
                <div className="mt-2"><HoursField id="business-hours" value={hours} onChange={setHours} /></div>
                {hours && <button type="button" onClick={() => setHours(null)} className="mt-1 min-h-10 text-sm text-primary underline-offset-2 hover:underline">{t('businessForm.removeHours')}</button>}
              </div>
              {heading('legal')}
              <LegalFields value={details} errors={errors} onChange={setDetails} />
              {heading('policies')}
              <ReturnPolicyField value={details} errors={errors} onChange={setDetails} />
              {heading('privacy')}
            </>
          )}
          <VisibilityFieldset value={business.visibility} onChange={visibility => setBusiness({ ...business, visibility })} />
          <fieldset data-page-guide="biz-create-public" className="rounded-xl border border-border/50 p-3">
            <legend className="px-1 text-sm font-medium">{t(fromProfile ? 'businessForm.publicLegendProfile' : 'businessForm.publicLegend')}</legend>
            <p className="text-xs text-muted-foreground mb-2">{t('businessForm.publicHint')}</p>
            {([["business_contact_phone", "businessForm.publicPhone"], ["business_contact_email", "businessForm.publicEmail"], ["business_address", "businessForm.publicAddress"]] as const).map(([field, labelKey]) => (
              <label key={field} className="flex items-center gap-2 py-1 text-sm">
                <input type="checkbox" checked={business.public_contact_fields.includes(field)} onChange={e => setBusiness({ ...business, public_contact_fields: e.target.checked ? [...business.public_contact_fields, field] : business.public_contact_fields.filter(f => f !== field) })} />
                {t(labelKey)}
              </label>
            ))}
            <p className={`mt-1 text-xs ${business.public_contact_fields.includes('business_address') ? 'text-warning-subtle-foreground' : 'text-muted-foreground'}`}>
              {t(business.public_contact_fields.includes('business_address') ? 'businessForm.addressPublicNote' : 'businessForm.addressHiddenNote')} {t('businessForm.addressSeparate')}
            </p>
          </fieldset>
          {!fromProfile && (
            <div>
              <Label htmlFor="pickup-address">{t('businessForm.pickup')}</Label>
              <Input id="pickup-address" value={business.pickup_address} onChange={e => setBusiness({...business, pickup_address: e.target.value})} placeholder={t('businessForm.pickupPlaceholder')} maxLength={500} className="mt-1 h-11" />
            </div>
          )}
          {heading('look')}
          <div data-page-guide="biz-create-color">
            <Label>{t('businessForm.themeColor')}</Label>
            <div className="flex gap-2 mt-2">
              {["#D4AF37", "#3B82F6", "#8B5CF6", "#06B6D4", "#F97316", "#EC4899", "#10B981", "#EF4444"].map(color => (
                <button key={color} type="button" aria-label={t('businessForm.themeColorOption', { color })} aria-pressed={business.business_theme_color === color} onClick={() => setBusiness({...business, business_theme_color: color})} className={`w-8 h-8 rounded-full border-2 transition-all ${business.business_theme_color === color ? "border-foreground scale-110" : "border-transparent"}`} style={{ backgroundColor: color }} />
              ))}
            </div>
          </div>
          <Button data-page-guide="biz-create-submit" onClick={handleSave} disabled={saving || uploading || (isEdit && !loaded) || !business.business_name.trim() || (typePickerOn
            // An existing business may keep a category the picker doesn't know yet (e.g. "food").
            ? (isEdit ? !(business.business_main_category || business.business_category) : !business.business_main_category || !business.business_type)
            : !business.business_category)} className="w-full h-11 rounded-full bg-primary hover:bg-primary-hover">
            {saving ? t('product.saving') : uploading ? t('businessForm.uploading') : isEdit ? t('businessForm.update') : t('businessForm.create')}
          </Button>
          {isEdit && !fromProfile && (
            <>
              <PaymentAccountsManager businessId={id} />
              <DeliveryOptionsManager businessId={id} />
              <AppointmentSetupManager businessId={id} businessType={business.business_type} />
              <GiftManager businessId={id} />
              {savedName && <DeleteBusinessSection businessId={id} businessName={savedName} />}
            </>
          )}
        </div>
      </div>
  );
}

export default function BusinessCreatePage() {
  return <ErrorBoundary><BusinessCreate /></ErrorBoundary>;
}
