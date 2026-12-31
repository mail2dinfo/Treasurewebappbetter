// BULK-RECEIVABLE-PAYMENT START
// Rollback: delete this file and remove its use from Receivables.js.
import React, { useEffect, useMemo, useState } from 'react';
import { downloadReactPdf } from '../utils/lazyPdf';
import { FiAlertCircle, FiCalendar, FiCheck, FiDownload, FiMapPin, FiPhone, FiPrinter, FiSearch, FiUser, FiX } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { toast } from 'react-toastify';
import { useLedgerAccountContext } from '../context/ledgerAccount_context';
import { useLedgerEntryContext } from '../context/ledgerEntry_context';
import { useUserContext } from '../context/user_context';
import { API_BASE_URL } from '../utils/apiConfig';
import { getChitCompanyMembershipId } from '../utils/chitMembership';
import { formatReceivableDueNo } from '../utils/formatReceivableDueNo';

const formatCurrency = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;

const formatDate = (value) => {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString('en-GB');
};

const subscriberKey = (row) => String(row?.subscriber_id || row?.phone || row?.name || '').trim();

const subscriberRegion = (row) => String(row?.aob || row?.area || row?.region || '').trim();

const groupKey = (row) => String(row?.group_id || row?.group_name || '').trim();

const ReceivableBulkPaymentModal = ({ isOpen, onClose, receivables, fetchReceivables }) => {
    const { user } = useUserContext();
    const { ledgerAccounts, fetchLedgerAccounts } = useLedgerAccountContext();
    const { fetchLedgerEntries } = useLedgerEntryContext();
    const membershipId = getChitCompanyMembershipId(user);
    const userCompany = user?.results?.userCompany;

    const [search, setSearch] = useState('');
    const [selectedKey, setSelectedKey] = useState('');
    const [groupFilter, setGroupFilter] = useState('');
    const [checkedIds, setCheckedIds] = useState([]);
    const [paymentMethod, setPaymentMethod] = useState('');
    const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
    const [reviewing, setReviewing] = useState(false);
    const [paying, setPaying] = useState(false);
    const [receipts, setReceipts] = useState([]);

    useEffect(() => {
        if (!isOpen) return;
        setSearch('');
        setSelectedKey('');
        setGroupFilter('');
        setCheckedIds([]);
        setPaymentMethod('');
        setPaymentDate(new Date().toISOString().split('T')[0]);
        setReviewing(false);
        setPaying(false);
        setReceipts([]);
        fetchLedgerAccounts?.();
    }, [isOpen, fetchLedgerAccounts]);

    const allSubscribers = useMemo(() => {
        const seen = new Map();
        (receivables || []).forEach((row) => {
            const key = subscriberKey(row);
            if (!key || seen.has(key)) return;
            seen.set(key, {
                key,
                name: row.name || '',
                phone: row.phone || '',
                region: subscriberRegion(row),
            });
        });
        return [...seen.values()];
    }, [receivables]);

    const subscribers = useMemo(() => {
        const query = search.trim().toLowerCase();
        return allSubscribers.filter((person) => {
            if (!query) return true;
            return String(person.name).toLowerCase().includes(query)
                || String(person.phone).toLowerCase().includes(query)
                || String(person.region).toLowerCase().includes(query);
        });
    }, [allSubscribers, search]);

    const selectedReceivables = useMemo(() => {
        if (!selectedKey) return [];
        return (receivables || []).filter((row) => subscriberKey(row) === selectedKey && Number(row.rbdue) > 0);
    }, [receivables, selectedKey]);

    const groupOptions = useMemo(() => {
        const seen = new Map();
        selectedReceivables.forEach((row) => {
            const key = groupKey(row);
            if (!key || seen.has(key)) return;
            seen.set(key, row.group_name || 'Unnamed group');
        });
        return [...seen.entries()]
            .map(([key, name]) => ({ key, name }))
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true }));
    }, [selectedReceivables]);

    const visibleReceivables = useMemo(() => {
        if (!groupFilter) return selectedReceivables;
        return selectedReceivables.filter((row) => groupKey(row) === groupFilter);
    }, [selectedReceivables, groupFilter]);

    const selectedSubscriber = allSubscribers.find((person) => person.key === selectedKey)
        || (receivables || []).find((row) => subscriberKey(row) === selectedKey);

    const checkedRows = visibleReceivables.filter((row) => checkedIds.includes(row.id));
    const total = checkedRows.reduce((sum, row) => sum + Number(row.rbdue || 0), 0);

    const selectSubscriber = (key) => {
        setSelectedKey(key);
        setGroupFilter('');
        const rows = (receivables || []).filter((row) => subscriberKey(row) === key && Number(row.rbdue) > 0);
        setCheckedIds(rows.map((row) => row.id));
    };

    const changeGroupFilter = (value) => {
        setGroupFilter(value);
        const rows = selectedReceivables.filter((row) => !value || groupKey(row) === value);
        setCheckedIds(rows.map((row) => row.id));
    };

    const toggleReceivable = (id) => {
        setCheckedIds((current) => (
            current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
        ));
    };

    const openReview = () => {
        const account = ledgerAccounts.find((item) => item.account_name === paymentMethod);
        if (!account) {
            toast.error('Please select a payment method.');
            return;
        }
        if (!checkedRows.length) {
            toast.error('Select at least one receivable.');
            return;
        }
        if (!membershipId) {
            toast.error('Company membership is missing. Please re-login.');
            return;
        }
        setReviewing(true);
    };

    const handlePay = async () => {
        const account = ledgerAccounts.find((item) => item.account_name === paymentMethod);
        if (!account || !checkedRows.length || !membershipId) return;

        setPaying(true);
        try {
            const response = await fetch(`${API_BASE_URL}/receipts/bulk`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${user?.results?.token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    subscriberId: checkedRows[0].subscriber_id,
                    receivableIds: checkedRows.map((row) => row.id),
                    paymentMethod: account.account_name,
                    paymentMethodId: account.id,
                    transactedDate: paymentDate,
                    membershipId,
                }),
            });
            const data = await response.json();
            if (!response.ok || data?.error) {
                toast.error(data?.message || 'Bulk payment failed. No receivables were paid.');
                return;
            }

            const created = data?.results?.receipts || [];
            setReceipts(created.map((receipt) => {
                const source = checkedRows.find((row) => row.id === receipt.receivableId) || {};
                return {
                    ...receipt,
                    subscriberName: receipt.subscriberName || source.name,
                    phone: source.phone,
                    dueNo: formatReceivableDueNo(source),
                    groupName: receipt.groupName || source.group_name,
                    auctionDate: receipt.auctionDate || source.auct_date,
                    paymentAmount: receipt.paymentAmount,
                    paymentMethod: receipt.paymentMethod || account.account_name,
                    paymentType: 'FULL',
                    transactedDate: receipt.transactedDate || paymentDate,
                    billNumber: receipt.billNumber || receipt.receiptId,
                };
            }));
            fetchReceivables?.();
            fetchLedgerAccounts?.();
            fetchLedgerEntries?.();
            toast.success('Bulk payment completed.');
        } catch (error) {
            toast.error(error.message || 'Bulk payment failed. No receivables were paid.');
        } finally {
            setPaying(false);
        }
    };

    const combinedBill = useMemo(() => {
        if (!receipts.length) return null;
        const totalPaid = receipts.reduce((sum, receipt) => sum + Number(receipt.paymentAmount || 0), 0);
        const billNumbers = receipts.map((receipt) => receipt.billNumber).filter(Boolean).join(', ');
        return {
            subscriberName: receipts[0].subscriberName,
            phone: receipts[0].phone || selectedSubscriber?.phone,
            paymentMethod: receipts[0].paymentMethod,
            transactedDate: receipts[0].transactedDate,
            billNumbers,
            totalPaid,
            lines: receipts.map((receipt) => ({
                key: receipt.billNumber,
                label: `${receipt.groupName || '-'} · Due ${receipt.dueNo || '-'} · ${formatDate(receipt.auctionDate)} · Bill ${receipt.billNumber}`,
                amount: receipt.paymentAmount,
            })),
        };
    }, [receipts, selectedSubscriber]);

    const sendWhatsApp = () => {
        if (!combinedBill) return;
        const digits = String(combinedBill.phone || '').replace(/\D/g, '');
        if (digits.length < 10) {
            toast.error('Subscriber phone number is missing.');
            return;
        }
        const phone = digits.length === 10 ? `91${digits}` : digits;
        const company = Array.isArray(userCompany) ? userCompany[0] : userCompany;
        const message = [
            `Payment Receipt${company?.name || company?.company_name ? ` from ${company.name || company.company_name}` : ''}`,
            '',
            `Bill No: ${combinedBill.billNumbers || '-'}`,
            `Subscriber Name: ${combinedBill.subscriberName || '-'}`,
            `Receivable Date: ${formatDate(combinedBill.transactedDate)}`,
            `Payment Method: ${combinedBill.paymentMethod || '-'}`,
            'Payment Type: FULL',
            '',
            ...combinedBill.lines.map((line) => `${line.label} : ${formatCurrency(line.amount)}`),
            '',
            `Total Paid: ${formatCurrency(combinedBill.totalPaid)}`,
            '',
            'Thank you for your payment.',
        ].join('\n');
        window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    };

    const printReceipt = () => {
        const node = document.getElementById('bulk-receipt-combined');
        if (!node) return;
        const printWindow = window.open('', '_blank');
        if (!printWindow) return;
        printWindow.document.write('<html><head><title>Receipt</title>');
        printWindow.document.write('<style>body { font-family: Arial; padding: 20px; } .receipt-row { display: flex; justify-content: space-between; padding: 4px 0; }</style>');
        printWindow.document.write('</head><body>');
        printWindow.document.write(node.innerHTML);
        printWindow.document.write('</body></html>');
        printWindow.document.close();
        printWindow.print();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col">
                <div className="bg-custom-red text-white px-5 py-4 flex items-center justify-between">
                    <h3 className="text-lg font-bold">
                        {receipts.length ? 'Bulk payment receipt' : reviewing ? 'Confirm Payment' : selectedKey ? 'Bulk Payment' : 'Search Subscriber'}
                    </h3>
                    <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10" aria-label="Close">
                        <FiX className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-5 overflow-y-auto space-y-4">
                    {reviewing && !combinedBill ? (
                        <div className="space-y-4">
                            <div className="text-center">
                                <div className="w-14 h-14 mx-auto mb-3 bg-yellow-100 rounded-full flex items-center justify-center">
                                    <FiAlertCircle className="w-7 h-7 text-yellow-600" />
                                </div>
                                <p className="text-sm text-gray-600">Review the full payment before it is posted. Nothing is saved until you confirm.</p>
                            </div>

                            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                                <div className="flex items-start gap-3 pb-3 border-b border-gray-200">
                                    <div className="w-11 h-11 rounded-full bg-custom-red/10 text-custom-red flex items-center justify-center flex-shrink-0">
                                        <FiUser className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs uppercase tracking-wide text-gray-500">Subscriber</p>
                                        <p className="text-lg font-bold text-gray-900 truncate">{selectedSubscriber?.name || 'Subscriber'}</p>
                                        <p className="text-sm text-gray-600 flex items-center gap-1.5 mt-0.5">
                                            <FiPhone className="w-3.5 h-3.5" />
                                            {selectedSubscriber?.phone || '-'}
                                        </p>
                                        <p className="text-sm text-gray-600 flex items-center gap-1.5 mt-0.5">
                                            <FiMapPin className="w-3.5 h-3.5" />
                                            {selectedSubscriber?.region || selectedSubscriber?.aob || selectedSubscriber?.area || '-'}
                                        </p>
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 text-sm">
                                    <div>
                                        <p className="text-xs text-gray-500">Payment Method</p>
                                        <p className="font-semibold text-gray-900">{paymentMethod}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500 flex items-center gap-1"><FiCalendar className="w-3.5 h-3.5" />Payment Date</p>
                                        <p className="font-semibold text-gray-900">{formatDate(paymentDate)}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500">Payment Type</p>
                                        <p className="font-semibold text-gray-900">Full Payment</p>
                                    </div>
                                </div>
                            </div>

                            <div className="border border-gray-200 rounded-xl overflow-hidden">
                                <div className="hidden sm:grid grid-cols-12 gap-2 bg-[#003366] text-white px-4 py-2.5 text-xs font-semibold uppercase tracking-wide">
                                    <span className="col-span-5">Group</span>
                                    <span className="col-span-3">Auction Date</span>
                                    <span className="col-span-2">Due No</span>
                                    <span className="col-span-2 text-right">Amount</span>
                                </div>
                                <div className="divide-y divide-gray-100">
                                    {checkedRows.map((row) => (
                                        <div key={row.id} className="px-4 py-3 sm:grid sm:grid-cols-12 sm:gap-2 sm:items-center">
                                            <div className="sm:col-span-5 min-w-0">
                                                <p className="font-semibold text-gray-900 break-words">{row.group_name || '-'}</p>
                                                <p className="sm:hidden text-xs text-gray-500 mt-1">
                                                    Auction {formatDate(row.auct_date)} · Due {formatReceivableDueNo(row)}
                                                </p>
                                            </div>
                                            <div className="hidden sm:block sm:col-span-3 text-sm text-gray-700">{formatDate(row.auct_date)}</div>
                                            <div className="hidden sm:block sm:col-span-2 text-sm text-gray-700">{formatReceivableDueNo(row)}</div>
                                            <div className="sm:col-span-2 text-right font-bold text-red-700 mt-1 sm:mt-0">{formatCurrency(row.rbdue)}</div>
                                        </div>
                                    ))}
                                </div>
                                <div className="flex justify-between items-center px-4 py-3 bg-red-50 border-t border-red-100">
                                    <span className="font-semibold text-gray-800">Total to pay · {checkedRows.length} due{checkedRows.length === 1 ? '' : 's'}</span>
                                    <span className="text-lg font-bold text-custom-red">{formatCurrency(total)}</span>
                                </div>
                            </div>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setReviewing(false)}
                                    disabled={paying}
                                    className="flex-1 py-3 bg-gray-500 text-white font-semibold rounded-lg disabled:opacity-50"
                                >
                                    Back
                                </button>
                                <button
                                    type="button"
                                    onClick={handlePay}
                                    disabled={paying}
                                    className="flex-1 py-3 bg-custom-red text-white font-semibold rounded-lg disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    {paying ? 'Processing...' : (
                                        <>
                                            <FiCheck className="w-4 h-4" />
                                            Confirm Payment
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    ) : combinedBill ? (
                        <div className="border border-gray-200 rounded-lg overflow-hidden">
                            <div id="bulk-receipt-combined" className="p-4 space-y-2">
                                <div className="flex justify-between bg-[#003366] text-white rounded px-3 py-2 text-sm font-semibold">
                                    <span>Receivable Details</span>
                                    <span>Billno: {combinedBill.billNumbers}</span>
                                </div>
                                <div className="receipt-row flex justify-between text-sm"><span>Subscriber Name:</span><span className="font-semibold">{combinedBill.subscriberName}</span></div>
                                <div className="receipt-row flex justify-between text-sm"><span>Payment Method:</span><span className="font-semibold">{combinedBill.paymentMethod}</span></div>
                                <div className="receipt-row flex justify-between text-sm"><span>Payment Date:</span><span className="font-semibold">{formatDate(combinedBill.transactedDate)}</span></div>
                                <div className="receipt-row flex justify-between text-sm"><span>Payment Type:</span><span className="font-semibold">FULL</span></div>
                                {combinedBill.lines.map((line) => (
                                    <div key={line.key} className="receipt-row flex justify-between gap-3 text-sm border-t border-gray-100 pt-2">
                                        <span>{line.label}</span>
                                        <span className="font-semibold whitespace-nowrap">{formatCurrency(line.amount)}</span>
                                    </div>
                                ))}
                                <div className="receipt-row flex justify-between text-sm font-bold border-t border-gray-200 pt-2">
                                    <span>Total Paid</span>
                                    <span>{formatCurrency(combinedBill.totalPaid)}</span>
                                </div>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2 p-3 bg-gray-50">
                                <button type="button" onClick={sendWhatsApp} className="flex-1 py-2 px-3 bg-green-600 text-white rounded-lg text-sm font-semibold flex items-center justify-center gap-2">
                                    <FaWhatsapp className="w-4 h-4" />
                                    Send Bill
                                </button>
                                <button type="button" onClick={printReceipt} className="flex-1 py-2 px-3 bg-blue-600 text-white rounded-lg text-sm font-semibold flex items-center justify-center gap-2">
                                    <FiPrinter className="w-4 h-4" />
                                    Print
                                </button>
                                <button
                                    type="button"
                                    className="flex-1 w-full py-2 px-3 bg-custom-red text-white rounded-lg text-sm font-semibold flex items-center justify-center gap-2"
                                    onClick={async () => {
                                        const { default: ReceivableReceitPdf } = await import('./PDF/ReceivableReceitPdf');
                                        await downloadReactPdf(
                                            <ReceivableReceitPdf
                                                receivableData={{
                                                    subscriberName: combinedBill.subscriberName,
                                                    billNumber: combinedBill.billNumbers,
                                                    paymentType: 'FULL',
                                                    paymentMethod: combinedBill.paymentMethod,
                                                    transactedDate: formatDate(combinedBill.transactedDate),
                                                    paymentAmount: combinedBill.totalPaid,
                                                    lineItems: combinedBill.lines,
                                                    lineTotal: combinedBill.totalPaid,
                                                }}
                                                companyData={userCompany}
                                            />,
                                            `Receipt-${combinedBill.billNumbers.replace(/,\s*/g, '-')}.pdf`
                                        );
                                    }}
                                >
                                    <FiDownload className="w-4 h-4" />
                                    Download PDF
                                </button>
                            </div>
                        </div>
                    ) : !selectedKey ? (
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Search subscriber</label>
                                <div className="relative">
                                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                    <input
                                        type="text"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Name, phone or region"
                                        className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-custom-red/30 focus:border-custom-red"
                                    />
                                </div>
                            </div>
                            <div className="max-h-72 overflow-y-auto border border-gray-200 rounded-xl divide-y divide-gray-100">
                                {subscribers.length ? subscribers.map((person) => (
                                    <button
                                        key={person.key}
                                        type="button"
                                        onClick={() => selectSubscriber(person.key)}
                                        className="w-full text-left px-3 py-2.5 flex items-center gap-3 hover:bg-gray-50"
                                    >
                                        <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 bg-gray-100 text-gray-500">
                                            <FiUser className="w-4 h-4" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-semibold truncate text-gray-900">
                                                {person.name || 'Subscriber'}
                                            </p>
                                            <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                                                <FiPhone className="w-3 h-3" />
                                                {person.phone || 'No phone'}
                                            </p>
                                        </div>
                                        <span className="text-xs text-gray-500 flex items-center gap-1 flex-shrink-0">
                                            <FiMapPin className="w-3 h-3" />
                                            {person.region || '-'}
                                        </span>
                                    </button>
                                )) : (
                                    <p className="px-3 py-3 text-sm text-gray-500">No subscriber matches this search.</p>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSelectedKey('');
                                            setGroupFilter('');
                                            setCheckedIds([]);
                                            setPaymentMethod('');
                                        }}
                                        className="text-sm font-semibold text-custom-red"
                                    >
                                        Back to search
                                    </button>
                                    <div className="bg-gradient-to-br from-gray-50 to-white border border-gray-200 rounded-xl p-4 shadow-sm">
                                        <div className="flex items-center gap-3 mb-4">
                                            <div className="w-12 h-12 rounded-full bg-custom-red text-white flex items-center justify-center flex-shrink-0">
                                                <FiUser className="w-6 h-6" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-xs uppercase tracking-wide text-gray-500">Selected subscriber</p>
                                                <p className="text-xl font-bold text-gray-900 truncate">{selectedSubscriber?.name || 'Subscriber'}</p>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            <div className="bg-white border border-gray-200 rounded-lg px-3 py-2.5">
                                                <p className="text-xs text-gray-500 flex items-center gap-1"><FiUser className="w-3.5 h-3.5" />Name</p>
                                                <p className="font-semibold text-gray-900 mt-1 break-words">{selectedSubscriber?.name || '-'}</p>
                                            </div>
                                            <div className="bg-white border border-gray-200 rounded-lg px-3 py-2.5">
                                                <p className="text-xs text-gray-500 flex items-center gap-1"><FiPhone className="w-3.5 h-3.5" />Phone</p>
                                                <p className="font-semibold text-gray-900 mt-1">{selectedSubscriber?.phone || '-'}</p>
                                            </div>
                                            <div className="bg-white border border-gray-200 rounded-lg px-3 py-2.5">
                                                <p className="text-xs text-gray-500 flex items-center gap-1"><FiMapPin className="w-3.5 h-3.5" />Region</p>
                                                <p className="font-semibold text-gray-900 mt-1">{selectedSubscriber?.region || selectedSubscriber?.aob || selectedSubscriber?.area || '-'}</p>
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Filter by group</label>
                                        <select
                                            value={groupFilter}
                                            onChange={(e) => changeGroupFilter(e.target.value)}
                                            className="w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-white"
                                        >
                                            <option value="">All groups</option>
                                            {groupOptions.map((group) => (
                                                <option key={group.key} value={group.key}>{group.name}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="border border-gray-200 rounded-xl overflow-hidden">
                                        <div className="hidden sm:grid grid-cols-12 gap-2 bg-[#003366] text-white px-4 py-2.5 text-xs font-semibold uppercase tracking-wide">
                                            <span className="col-span-1">Pay</span>
                                            <span className="col-span-4">Group</span>
                                            <span className="col-span-3">Auction Date</span>
                                            <span className="col-span-2">Due No</span>
                                            <span className="col-span-2 text-right">Amount</span>
                                        </div>
                                        <div className="divide-y divide-gray-100">
                                            {visibleReceivables.length ? visibleReceivables.map((row) => (
                                                <label
                                                    key={row.id}
                                                    className={`px-4 py-3 flex items-start gap-3 sm:grid sm:grid-cols-12 sm:gap-2 sm:items-center cursor-pointer ${checkedIds.includes(row.id) ? 'bg-white' : 'bg-gray-50'}`}
                                                >
                                                    <div className="sm:col-span-1 pt-0.5 sm:pt-0">
                                                        <input
                                                            type="checkbox"
                                                            className="w-4 h-4 accent-custom-red"
                                                            checked={checkedIds.includes(row.id)}
                                                            onChange={() => toggleReceivable(row.id)}
                                                        />
                                                    </div>
                                                    <div className="sm:col-span-4 min-w-0 flex-1">
                                                        <p className="font-semibold text-gray-900 break-words">{row.group_name || '-'}</p>
                                                        <p className="sm:hidden text-xs text-gray-500 mt-1">
                                                            Auction {formatDate(row.auct_date)} · Due {formatReceivableDueNo(row)}
                                                        </p>
                                                    </div>
                                                    <div className="hidden sm:block sm:col-span-3 text-sm text-gray-700">{formatDate(row.auct_date)}</div>
                                                    <div className="hidden sm:block sm:col-span-2 text-sm text-gray-700">{formatReceivableDueNo(row)}</div>
                                                    <div className="sm:col-span-2 text-right font-bold text-red-700 mt-1 sm:mt-0">{formatCurrency(row.rbdue)}</div>
                                                </label>
                                            )) : (
                                                <p className="px-4 py-6 text-sm text-center text-gray-500">No receivables match this group.</p>
                                            )}
                                        </div>
                                        <div className="flex justify-between items-center px-4 py-3 bg-red-50 border-t border-red-100">
                                            <span className="font-semibold text-gray-800">Total to pay · {checkedRows.length} due{checkedRows.length === 1 ? '' : 's'}</span>
                                            <span className="text-lg font-bold text-custom-red">{formatCurrency(total)}</span>
                                        </div>
                                    </div>

                                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                                        <p className="text-xs uppercase tracking-wide text-gray-500 mb-3">Payment details</p>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                                                    <FiCalendar className="w-3.5 h-3.5" />
                                                    Payment Date
                                                </label>
                                                <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-white" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
                                                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-white">
                                                    <option value="">-- Select Payment Method --</option>
                                                    {ledgerAccounts.map((account) => (
                                                        <option key={account.id} value={account.account_name}>{account.account_name}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={openReview}
                                        disabled={!checkedRows.length}
                                        className="w-full py-3 bg-custom-red text-white font-semibold rounded-lg disabled:opacity-50"
                                    >
                                        {`Review ${formatCurrency(total)}`}
                                    </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ReceivableBulkPaymentModal;
// BULK-RECEIVABLE-PAYMENT END
