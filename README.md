### README for main.js in Web-OpenRouter-metadata
##### NOTE: requires an OpenRouter api-key (OPENROUTER_KEY) which should be copied into a file .env) and paying for OpenRouter credits<br>
###### see https://openrouter.ai/settings/credits<br><br>

##### USAGE:
###### cd Web-OpenRouter-metadata

###### Web-OpenRouter-metadata> npm run dev

###### enter localhost:5173  in browser url area

###### copy and paste the OPENAI_API_KEY value into 'enter OPENAI API Key' text area (begins with sk)

###### choose a .gltf, .glb or .txt file -  the text-file must contain the following:
```{"extras":{"metadata":"<string>"}} ```


###### [1] Summarize summarizes the 'extras.metadata' document  - writes to Summary

###### [2] Ask a Question returns answers to queries about the entire metadata, or even displaying the entire metadata - writes to Answer

