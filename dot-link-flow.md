```mermaid
flowchart TD
    A[Run ./dot link] --> B[Find tracked, non-ignored files under .dotfiles/home]
    B --> C[For each relative path, build target under $HOME]
    C --> D{Already the correct symlink?}
    D -- Yes --> E[Leave it unchanged]
    D -- No --> F{Does a file or symlink already exist at target?}
    F -- Yes --> G[Move existing target to timestamped backups folder]
    F -- No --> H[Create target parent directory]
    G --> H
    H --> I[Create symlink from $HOME target to .dotfiles/home source]
    E --> J{More files?}
    I --> J
    J -- Yes --> C
    J -- No --> K[Done]
```
