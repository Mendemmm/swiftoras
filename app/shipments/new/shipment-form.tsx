'use client';

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { collection, doc, getDocs, query, runTransaction, where, writeBatch } from 'firebase/firestore';
import { firebaseDb } from '../../lib/firebase';
import { FormFeedback, InputField } from '../../ui/forms';
import { AddressSearch } from '../../ui/address-search';
import { isSwiftoraTrackingNumber, publicPackageDescription, publicPlaceLabel, randomSwiftoraTrackingNumber, shipmentUrl } from '../data';

type Item = { id: number; quantity: string; description: string; value: string };
type CustomerOption = { id: string; email: string; full_name: string };
type Coordinates = { latitude: number; longitude: number };

const newItem = (id: number): Item => ({ id, quantity: '1', description: '', value: '' });

export function ShipmentForm({ requestId, staffId, staff }: { requestId: string; staffId: string; staff: boolean }) {
  const [freightType, setFreightType] = useState('Air Freight');
  const [destinationMode, setDestinationMode] = useState<'pickup' | 'delivery'>('pickup');
  const [shipperEmail, setShipperEmail] = useState('');
  const [customerId, setCustomerId] = useState(staff ? '' : staffId);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [senderFirstName, setSenderFirstName] = useState('');
  const [senderLastName, setSenderLastName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [senderAddress, setSenderAddress] = useState('');
  const [senderCoordinates, setSenderCoordinates] = useState<Coordinates | null>(null);
  const [recipientFirstName, setRecipientFirstName] = useState('');
  const [recipientLastName, setRecipientLastName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientAddress, setRecipientAddress] = useState('');
  const [recipientCoordinates, setRecipientCoordinates] = useState<Coordinates | null>(null);
  const [items, setItems] = useState<Item[]>([newItem(1)]);
  const [trackingNumber, setTrackingNumber] = useState('');
  const [estimate, setEstimate] = useState('');
  const [weight, setWeight] = useState('');
  const [distance, setDistance] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [lookupMessage, setLookupMessage] = useState('');
  const [uploadMessage, setUploadMessage] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!staff) return;
    getDocs(query(collection(firebaseDb(), 'profiles'), where('role', '==', 'customer'))).then(snapshot => {
      setCustomers(snapshot.docs.map(item => ({ id: item.id, email: String(item.data().email ?? ''), full_name: String(item.data().full_name ?? '') })));
    }).catch(() => setCustomers([]));
  }, [staff]);

  const totalValue = useMemo(() => items.reduce((total, item) => {
    const quantity = Number(item.quantity) || 0;
    const value = Number(item.value) || 0;
    return total + quantity * value;
  }, 0), [items]);
  const estimatedCost = useMemo(() => {
    const weightRate: Record<string, number> = { 'Air Freight': 850, 'Ocean Freight': 380, 'Land Freight': 520, 'Choose for Me': 600 };
    const kg = Number(weight) || 0;
    const km = Number(distance) || 0;
    return kg && km ? Math.round(kg * (weightRate[freightType] ?? 600) + km * 25) : 0;
  }, [distance, freightType, weight]);

  const updateItem = (id: number, key: keyof Omit<Item, 'id'>, value: string) => {
    setItems(current => current.map(item => item.id === id ? { ...item, [key]: value } : item));
  };

  const addItem = () => setItems(current => [...current, newItem(Math.max(...current.map(item => item.id), 0) + 1)]);
  const removeItem = (id: number) => setItems(current => current.length === 1 ? current : current.filter(item => item.id !== id));

  async function lookupCustomer() {
    setError('');
    setLookupMessage('');
    const value = shipperEmail.trim().toLowerCase();
    if (!value || !value.includes('@')) { setError('Enter a valid shipper email address.'); return; }
    try {
      const result = await getDocs(query(collection(firebaseDb(), 'profiles'), where('email', '==', value), where('role', '==', 'customer')));
      const customer = result.docs[0];
      if (!customer) { setError('No customer account was found with that email address.'); return; }
      const option = { id: customer.id, email: String(customer.data().email ?? value), full_name: String(customer.data().full_name ?? '') };
      setCustomers(current => current.some(item => item.id === option.id) ? current : [...current, option]);
      setCustomerId(customer.id);
      setLookupMessage(`${option.full_name || option.email} selected.`);
    } catch { setError('Customer lookup failed. Try again.'); }
  }

  function chooseFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    const oversized = selected.some(file => file.size > 5 * 1024 * 1024);
    if (oversized || selected.length > 10) {
      setUploadMessage('Choose up to 10 files, each no larger than 5 MB.');
      setFiles([]);
      return;
    }
    setUploadMessage(selected.length ? `${selected.length} file${selected.length === 1 ? '' : 's'} selected.` : '');
    setFiles(selected);
  }

  async function saveShipment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const cleanItems = items.filter(item => item.description.trim());
    const requestedTracking = trackingNumber.trim().toUpperCase();
    const shipmentCustomerId = staff ? customerId : staffId;
    if (!shipmentCustomerId) { setError('Select or look up the shipper before saving.'); return; }
    if (!estimate) { setError('Choose an estimated delivery date.'); return; }
    if (!senderFirstName.trim() || !senderLastName.trim() || !senderPhone.trim() || !senderEmail.trim() || !senderAddress.trim()) { setError('Complete all sender details.'); return; }
    if (!recipientFirstName.trim() || !recipientLastName.trim() || !recipientPhone.trim() || !recipientEmail.trim() || !recipientAddress.trim()) { setError('Complete all recipient details.'); return; }
    if (!cleanItems.length || cleanItems.some(item => !item.quantity || Number(item.quantity) < 1 || !item.value || Number(item.value) < 0)) { setError('Add at least one item with a quantity, description, and value.'); return; }
    if (requestedTracking && (!staff || !isSwiftoraTrackingNumber(requestedTracking))) { setError('Staff-issued waybills must use the format SFT-2026-000001. Leave it blank to assign the next number.'); return; }
    const description = cleanItems.map(item => `${item.quantity} × ${item.description.trim()} ($${Number(item.value).toFixed(2)})`).join('; ');
    if (description.length > 500) { setError('Shorten the item descriptions so the package summary is 500 characters or fewer.'); return; }
    setPending(true);
    try {
      const db = firebaseDb();
      const createdAt = new Date().toISOString();
      const candidates = requestedTracking
        ? [requestedTracking]
        : staff
          ? [await runTransaction(db, async transaction => {
            const counterRef = doc(db, 'counters', 'tracking');
            const snapshot = await transaction.get(counterRef);
            const year = new Date().getUTCFullYear();
            const storedYear = Number(snapshot.data()?.year ?? year);
            const nextSequence = storedYear === year ? Math.max(1, Number(snapshot.data()?.next_sequence ?? 1)) : 1;
            transaction.set(counterRef, { year, next_sequence: nextSequence + 1, updated_at: new Date().toISOString() }, { merge: true });
            return `SFT-${year}-${String(nextSequence).padStart(6, '0')}`;
          })]
          : Array.from({ length: 5 }, () => randomSwiftoraTrackingNumber());
      let tracking = '';
      for (const candidate of candidates) {
        try {
          const shipmentRef = doc(db, 'shipments', candidate);
          const eventRef = doc(db, 'shipments', candidate, 'events', `${candidate}-packed`);
          const publicShipmentRef = doc(db, 'public_shipments', candidate);
          const publicEventRef = doc(db, 'public_shipments', candidate, 'events', `${candidate}-packed`);
          const shipment = {
              tracking_number: candidate,
              customer_id: shipmentCustomerId,
              created_by: staffId,
              request_id: requestId,
              origin: destinationMode === 'pickup' ? 'Pickup (Yaba, Lagos Office)' : senderAddress.trim(),
              destination: recipientAddress.trim(),
              public_origin: destinationMode === 'pickup' ? 'Yaba, Lagos' : publicPlaceLabel(senderAddress, 'Origin'),
              public_destination: publicPlaceLabel(recipientAddress, 'Destination'),
              origin_coordinates: senderCoordinates,
              destination_coordinates: recipientCoordinates,
              public_description: publicPackageDescription(cleanItems.map(item => `${item.quantity} × ${item.description.trim()}`).join('; ')),
              description,
              estimated_delivery: estimate,
              status: 'Packed',
              created_at: createdAt,
              updated_at: createdAt,
              freight_type: freightType,
              destination_mode: destinationMode,
              sender: { first_name: senderFirstName.trim(), last_name: senderLastName.trim(), phone: senderPhone.trim(), email: senderEmail.trim(), address: senderAddress.trim() },
              recipient: { first_name: recipientFirstName.trim(), last_name: recipientLastName.trim(), phone: recipientPhone.trim(), email: recipientEmail.trim(), address: recipientAddress.trim() },
              items: cleanItems.map(item => ({ quantity: Number(item.quantity), description: item.description.trim(), value: Number(item.value) })),
              declared_value: totalValue,
              weight_kg: Number(weight) || 0,
              distance_km: Number(distance) || 0,
              estimated_cost: estimatedCost,
              attachments: files.map(file => ({ name: file.name, size: file.size, type: file.type })),
          };
          const initialEvent = {
              status: 'Packed', occurred_at: createdAt, location: destinationMode === 'pickup' ? 'Yaba, Lagos Office' : senderAddress.trim(), note: 'Shipment created.', recorded_by: staffId,
          };
          const publicShipment = {
            tracking_number: candidate,
            origin: shipment.public_origin,
            destination: shipment.public_destination,
            description: shipment.public_description,
            freight_type: shipment.freight_type,
            estimated_delivery: shipment.estimated_delivery,
            status: shipment.status,
            created_at: shipment.created_at,
            updated_at: shipment.updated_at,
            origin_coordinates: shipment.origin_coordinates,
            destination_coordinates: shipment.destination_coordinates,
          };
          const publicEvent = {
            status: initialEvent.status,
            occurred_at: initialEvent.occurred_at,
            location: shipment.public_origin,
            note: initialEvent.note,
          };

          if (staff) {
            // Staff can read the candidate first, preserving collision checks.
            await runTransaction(db, async transaction => {
              if ((await transaction.get(shipmentRef)).exists()) throw new Error('tracking-collision');
              transaction.set(shipmentRef, shipment);
              transaction.set(eventRef, initialEvent);
              transaction.set(publicShipmentRef, publicShipment);
              transaction.set(publicEventRef, publicEvent);
            });
          } else {
            // Customers are not allowed to read arbitrary shipment IDs. A
            // write batch creates both documents atomically without a denied
            // pre-read of a document that does not exist yet.
            const batch = writeBatch(db);
            batch.set(shipmentRef, shipment);
            batch.set(eventRef, initialEvent);
            batch.set(publicShipmentRef, publicShipment);
            batch.set(publicEventRef, publicEvent);
            await batch.commit();
          }
          tracking = candidate;
          break;
        } catch (reason) {
          if (!(reason instanceof Error) || reason.message !== 'tracking-collision') throw reason;
        }
      }
      if (!tracking) throw new Error('tracking-collision');
      window.location.assign(shipmentUrl(tracking));
    } catch (reason) {
      const code = typeof reason === 'object' && reason !== null && 'code' in reason ? String((reason as { code?: unknown }).code ?? '') : '';
      console.error('Shipment save failed', reason);
      setError(reason instanceof Error && reason.message === 'tracking-collision'
        ? 'That tracking number already exists. Choose another one.'
        : code === 'permission-denied'
          ? 'Your account is not authorized to create this shipment. Sign out and back in, then try again.'
          : 'The shipment could not be saved. Try submitting again.');
    } finally { setPending(false); }
  }

  return (
    <form className="entry-form create-shipment-form" onSubmit={saveShipment} noValidate>
      <div className="shipment-form-columns">
        <div className="shipment-form-main">
          <p className="create-form-warning">Please complete all fields</p>
          <fieldset className="freight-choice"><legend className="sr-only">Freight type</legend>{['Air Freight', 'Ocean Freight', 'Land Freight', 'Choose for Me'].map(type => <label key={type}><input type="radio" name="freight" value={type} checked={freightType === type} onChange={event => setFreightType(event.target.value)} />{type}</label>)}</fieldset>
          <fieldset className="create-form-section"><legend>Destination</legend><div className="destination-choice"><label><input type="radio" name="destination-mode" checked={destinationMode === 'pickup'} onChange={() => setDestinationMode('pickup')} />Pickup (Yaba, Lagos Office)</label><label><input type="radio" name="destination-mode" checked={destinationMode === 'delivery'} onChange={() => setDestinationMode('delivery')} />Deliver to… <small>(additional fee applies)</small></label></div></fieldset>
          <fieldset className="create-form-section"><legend>Sender</legend><div className="details-grid three"><InputField label="First Name" name="sender-first-name" value={senderFirstName} onChange={event => setSenderFirstName(event.target.value)} required /><InputField label="Last Name" name="sender-last-name" value={senderLastName} onChange={event => setSenderLastName(event.target.value)} required /><InputField label="Phone" name="sender-phone" type="tel" value={senderPhone} onChange={event => setSenderPhone(event.target.value)} required /></div><div className="details-grid two"><InputField label="Email" name="sender-email" type="email" value={senderEmail} onChange={event => setSenderEmail(event.target.value)} required /><AddressSearch label="Full Address" name="sender-address" value={senderAddress} onChange={setSenderAddress} onSelect={setSenderCoordinates} placeholder="Search pickup address" required /></div></fieldset>
          <fieldset className="create-form-section"><legend>Recipient</legend><div className="details-grid three"><InputField label="First Name" name="recipient-first-name" value={recipientFirstName} onChange={event => setRecipientFirstName(event.target.value)} required /><InputField label="Last Name" name="recipient-last-name" value={recipientLastName} onChange={event => setRecipientLastName(event.target.value)} required /><InputField label="Phone" name="recipient-phone" type="tel" value={recipientPhone} onChange={event => setRecipientPhone(event.target.value)} required /></div><div className="details-grid two"><AddressSearch label="Address" name="recipient-address" value={recipientAddress} onChange={setRecipientAddress} onSelect={setRecipientCoordinates} placeholder="Search delivery address" required /><InputField label="Email" name="recipient-email" type="email" value={recipientEmail} onChange={event => setRecipientEmail(event.target.value)} required /></div></fieldset>
        </div>
        <aside className="shipment-form-side">
          <section className="package-panel">
            <h2>Item(s) in this package</h2>
            <div className="item-table" role="table" aria-label="Package items">
              <div className="item-table-head" role="row"><span>Quantity</span><span>Description</span><span>Value</span><span /></div>
              {items.map(item => <div className="item-row" role="row" key={item.id}><input aria-label="Quantity" type="number" min="1" value={item.quantity} onChange={event => updateItem(item.id, 'quantity', event.target.value)} /><input aria-label="Item description" placeholder="Item description" value={item.description} onChange={event => updateItem(item.id, 'description', event.target.value)} /><input aria-label="Value" type="number" min="0" step="0.01" placeholder="0.00" value={item.value} onChange={event => updateItem(item.id, 'value', event.target.value)} />{items.length > 1 && <button type="button" onClick={() => removeItem(item.id)} aria-label="Remove item">×</button>}</div>)}
            </div>
            <button className="add-item" type="button" onClick={addItem}>＋ More</button>
            <div className="package-total"><span>Total Value:</span><strong>${totalValue.toFixed(2)}</strong></div>
            <div className="shipper-grid">
              {staff ? <>
                <label className="select-field">Shipper<select value={customerId} onChange={event => setCustomerId(event.target.value)}><option value="">Select One</option>{customers.map(customer => <option key={customer.id} value={customer.id}>{customer.full_name || customer.email}</option>)}</select></label>
                <div className="shipper-lookup"><InputField label="Shipper email lookup" name="shipper-email" type="email" value={shipperEmail} onChange={event => { setShipperEmail(event.target.value); setLookupMessage(''); }} placeholder="customer@email.com" /><button className="secondary-button" type="button" onClick={lookupCustomer} disabled={pending}>Look up</button>{lookupMessage && <FormFeedback message={lookupMessage} />}</div>
              </> : <div className="customer-self"><span>Shipper</span><strong>Your account</strong><small>This shipment will be assigned to your customer account.</small></div>}
              {staff ? <InputField label="Waybill / Tracking Number" name="tracking-number" value={trackingNumber} onChange={event => setTrackingNumber(event.target.value.toUpperCase())} placeholder="SFT-2026-000001 (optional)" autoCapitalize="characters" /> : <div className="customer-self"><span>Waybill number</span><strong>Assigned by Swiftora operations</strong><small>Your waybill appears after the shipment is submitted.</small></div>}
              <InputField label="Estimated delivery date" name="estimate" type="date" value={estimate} onChange={event => setEstimate(event.target.value)} required />
            </div>
          </section>
          <section className="rate-calculator" aria-labelledby="rate-calculator-title"><div className="rate-calculator-heading"><div><p>Planning tool</p><h2 id="rate-calculator-title">Shipping Rate Calculator</h2></div><span aria-hidden="true">₦</span></div><div className="rate-calculator-fields"><InputField label="Package weight (kg)" name="weight" type="number" min="0" step="0.1" value={weight} onChange={event => setWeight(event.target.value)} placeholder="e.g. 12" /><InputField label="Route distance (km)" name="distance" type="number" min="0" step="1" value={distance} onChange={event => setDistance(event.target.value)} placeholder="e.g. 35" /></div><div className="rate-result"><span>Estimated shipping cost</span><strong>{estimatedCost ? `₦${estimatedCost.toLocaleString('en-NG')}` : 'Enter weight and distance'}</strong></div><small>Planning estimate only. Final rates may change after package review.</small></section>
          <section className="upload-panel"><h2>Upload Feature</h2><p>Optional, but recommended. Upload receipts, product photos, or other shipment files.</p><label className="upload-dropzone"><span className="upload-icon" aria-hidden="true">↑</span><strong>Drag and Drop Files Here or Click to Upload</strong><input type="file" multiple accept=".jpg,.jpeg,.png,.gif,.pdf" onChange={chooseFiles} /></label><small>Allowed types: jpg, png, jpeg, gif, pdf · Maximum size: 5 MB · Max files: 10</small>{uploadMessage && <p className="form-message">{uploadMessage}</p>}{files.length > 0 && <ul className="file-list">{files.map(file => <li key={`${file.name}-${file.size}`}>{file.name}</li>)}</ul>}</section>
        </aside>
      </div>
      <div className="create-form-footer"><FormFeedback error={error} /><button className="primary-button submit-shipment" type="submit" disabled={pending}>{pending ? 'Saving shipment…' : 'Submit shipment'}</button></div>
    </form>
  );
}
