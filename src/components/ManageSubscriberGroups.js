import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { API_BASE_URL, readApiResponse } from '../utils/apiConfig';
import { useUserContext } from '../context/user_context';
import {
    DEFAULT_SUBSCRIBER_DISPLAY,
    SUBSCRIBER_DISPLAY_ITEMS,
    normalizeSubscriberDisplay,
} from '../utils/subscriberGroupDisplay';
import Loading from './Loading';

const ManageSubscriberGroups = () => {
    const { user } = useUserContext();
    const token = user?.results?.token;
    const [settings, setSettings] = useState(DEFAULT_SUBSCRIBER_DISPLAY);
    const [loading, setLoading] = useState(true);
    const [savingKey, setSavingKey] = useState('');
    const [error, setError] = useState('');

    const loadSettings = useCallback(async () => {
        if (!token) {
            setLoading(false);
            setError('Please sign in to manage subscriber groups.');
            return;
        }
        setLoading(true);
        setError('');
        try {
            const response = await fetch(`${API_BASE_URL}/chit/subscriber-group-display`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await readApiResponse(response);
            if (!response.ok || data?.error) {
                throw new Error(data?.message || 'Failed to load subscriber group display settings');
            }
            setSettings(normalizeSubscriberDisplay(data?.results));
        } catch (err) {
            setError(err.message || 'Failed to load subscriber group display settings');
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        loadSettings();
    }, [loadSettings]);

    const updateItem = async (key, nextValue) => {
        if (!token || savingKey) return;
        const previous = settings;
        const nextSettings = { ...settings, [key]: nextValue };
        setSettings(nextSettings);
        setSavingKey(key);
        try {
            const response = await fetch(`${API_BASE_URL}/chit/subscriber-group-display`, {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(nextSettings),
            });
            const data = await readApiResponse(response);
            if (!response.ok || data?.error) {
                throw new Error(data?.message || 'Failed to save subscriber group display settings');
            }
            setSettings(normalizeSubscriberDisplay(data?.results || nextSettings));
            toast.success(nextValue ? 'Display on' : 'Display off');
        } catch (err) {
            setSettings(previous);
            toast.error(err.message || 'Failed to save subscriber group display settings');
        } finally {
            setSavingKey('');
        }
    };

    if (loading) {
        return <Loading label="Loading subscriber group display..." />;
    }

    if (error) {
        return (
            <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-6 text-sm text-red-700">
                {error}
            </div>
        );
    }

    return (
        <div className="space-y-3">
            <p className="text-sm text-[#666]">
                These settings apply to every subscriber group page for this company. Auction stays visible.
            </p>
            {SUBSCRIBER_DISPLAY_ITEMS.map((item) => {
                const isOn = settings[item.key] !== false;
                const busy = savingKey === item.key;
                return (
                    <div
                        key={item.key}
                        className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                        <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#333]">{item.label}</p>
                            <p className="mt-0.5 text-xs text-[#888]">{item.description}</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className={`text-xs font-semibold ${isOn ? 'text-green-700' : 'text-gray-500'}`}>
                                {isOn ? 'Display on' : 'Display off'}
                            </span>
                            <button
                                type="button"
                                disabled={Boolean(savingKey)}
                                onClick={() => updateItem(item.key, !isOn)}
                                className={`rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-60 ${
                                    isOn ? 'bg-gray-600 hover:bg-gray-700' : 'bg-[#d62828] hover:bg-red-700'
                                }`}
                            >
                                {busy ? 'Saving...' : (isOn ? 'Display off' : 'Display on')}
                            </button>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default ManageSubscriberGroups;
