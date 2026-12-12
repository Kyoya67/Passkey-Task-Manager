import { useState } from 'react';
import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { request } from '../services/api';

export function useAuth(onAuthenticated) {
  const [authenticated, setAuthenticated] = useState(null);
  const [loginMessage, setLoginMessage] = useState('');
  const [passkeyName, setPasskeyName] = useState('');
  const [registerMessage, setRegisterMessage] = useState('');
  const [loadingMessage, setLoadingMessage] = useState('');
  const login = async () => {
    setLoginMessage('');
    try {
      const { loginId, options } = await request('/auth/login/begin', { method: 'POST' });
      const credential = await startAuthentication({ optionsJSON: options.publicKey });
      await request('/auth/login/finish', {
        method: 'POST',
        body: JSON.stringify({ loginId, credential }),
      });
      setAuthenticated(true);
      setLoginMessage('');
      await onAuthenticated();
    } catch (error) {
      setLoginMessage(`ログインに失敗しました。HTTP ${error.status || '不明'}。`);
    }
  };
  const register = async () => {
    const name = passkeyName.trim();
    if (!name || [...name].length > 64) {
      setRegisterMessage('パスキー名を1〜64文字で入力してください。');
      return;
    }
    try {
      const { registrationId, options } = await request('/auth/registration/begin', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      const credential = await startRegistration({ optionsJSON: options.publicKey });
      await request('/auth/registration/finish', {
        method: 'POST',
        body: JSON.stringify({ registrationId, credential }),
      });
      setRegisterMessage('登録できました。パスキーでログインしてください。');
      setPasskeyName('');
    } catch (error) {
      setRegisterMessage(`登録に失敗しました（${error.message}）。`);
    }
  };
  const logout = async () => {
    await request('/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthenticated(false);
  };
  return {
    authenticated,
    setAuthenticated,
    login,
    logout,
    register,
    loginMessage,
    passkeyName,
    setPasskeyName,
    registerMessage,
    loadingMessage,
    setLoadingMessage,
  };
}
