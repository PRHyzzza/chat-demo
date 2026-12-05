import {
  hasDeepseekFeatures,
  PROVIDER_PRESETS,
  providerLabel,
} from '../../services/api/providers.js'
import {
  setProvider,
  setProviderOptions,
  useProvider,
  useSettings,
} from '../../services/settings.js'
import { useTranslate } from '../../i18n/index.js'
import { Select } from '../base/Select.js'
import { ApiKeyField, type ApiKeyEditor } from './ApiKeyField.js'
import styles from './Settings.module.css'

/**
 * 模型服务：选择内置服务商，填写 Base URL（DeepSeek 由构建配置决定）、模型与 API Key。
 * 每个服务商的连接配置分别保存，切换时自动带出各自的 Key。
 */
export const ProviderSection = ({ editor }: { editor: ApiKeyEditor }) => {
  const t = useTranslate()
  const locale = useSettings((state) => state.locale)
  const providerId = useSettings((state) => state.providerId)
  const provider = useProvider()
  const deepseek = hasDeepseekFeatures(provider.protocol)

  return (
    <>
      <div className={styles.providerSection}>
        <div className={styles.description}>{t('providerSectionDescription')}</div>
        <div className={styles.providerField}>
          <span className={styles.providerLabel}>{t('providerNameLabel')}</span>
          <Select
            ariaLabel={t('providerNameLabel')}
            value={providerId}
            options={PROVIDER_PRESETS.map((preset) => ({
              value: preset.id,
              label: providerLabel(preset, locale),
            }))}
            onChange={setProvider}
          />
        </div>
        {deepseek ? null : (
          <label className={styles.providerField}>
            <span className={styles.providerLabel}>{t('providerBaseUrlLabel')}</span>
            <input
              className={styles.providerInput}
              value={provider.baseUrl}
              spellCheck={false}
              autoComplete="off"
              placeholder={t('providerBaseUrlPlaceholder')}
              onChange={(event) => setProviderOptions({ baseUrl: event.target.value })}
            />
          </label>
        )}
        <label className={styles.providerField}>
          <span className={styles.providerLabel}>{t('providerModelLabel')}</span>
          <input
            className={styles.providerInput}
            value={provider.model}
            spellCheck={false}
            autoComplete="off"
            list={provider.models.length > 0 ? 'provider-model-options' : undefined}
            placeholder={t('providerModelPlaceholder')}
            onChange={(event) => setProviderOptions({ model: event.target.value })}
          />
          {provider.models.length > 0 ? (
            <datalist id="provider-model-options">
              {provider.models.map((model) => (
                <option key={model} value={model} />
              ))}
            </datalist>
          ) : null}
        </label>
        <div className={styles.providerHint}>
          {deepseek ? t('providerDeepseekNote') : t('providerGenericNote')}
        </div>
      </div>
      <ApiKeyField editor={editor} />
    </>
  )
}
